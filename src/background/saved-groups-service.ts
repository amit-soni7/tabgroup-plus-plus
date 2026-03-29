import type {
  SavedGroup,
  TabInfo,
  GroupColor,
  NativeFingerprint,
  NativeSyncState,
} from "../types/models";
import { getSavedGroups, setSavedGroups } from "../shared/storage";
import { generateId } from "../shared/constants";
import {
  getCurrentSession,
  createNativeGroup,
  updateNativeGroup,
  getTabsInGroup,
  closeTabsInGroup,
  getHighlightedTabs,
  focusNativeGroup,
  ungroupTab,
} from "./tab-group-service";
import { generateGroupName } from "./ai-naming-service";

interface NativeGroupSnapshot {
  nativeGroup: chrome.tabGroups.TabGroup;
  tabs: TabInfo[];
}

interface LiveGroupHandle {
  nativeGroupId: number;
  windowId: number;
  wasTemporary: boolean;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toTabInfo(tab: TabInfo): TabInfo {
  return {
    url: tab.url,
    title: tab.title,
    favIconUrl: tab.favIconUrl,
    pinned: tab.pinned,
  };
}

function buildFingerprint(
  title: string,
  color: GroupColor,
  tabs: TabInfo[],
): NativeFingerprint {
  return {
    orderedUrls: tabs.map((tab) => tab.url),
    title: title.trim(),
    color,
    tabCount: tabs.length,
  };
}

function getNativeSyncState(group: Pick<SavedGroup, "isLive" | "nativeParityDesired">): NativeSyncState {
  if (group.isLive) {
    return "live";
  }
  return group.nativeParityDesired ? "needs_repair" : "saved_only";
}

function finalizeGroupState(group: SavedGroup): void {
  group.lastNativeFingerprint = buildFingerprint(group.title, group.color, group.tabs);
  group.nativeSyncState = getNativeSyncState(group);
}

function setSavedOnlyState(group: SavedGroup, nativeParityDesired: boolean): void {
  group.isLive = false;
  group.liveGroupId = undefined;
  group.liveWindowId = undefined;
  group.nativeParityDesired = nativeParityDesired;
  finalizeGroupState(group);
}

function isSameTabSnapshot(a: TabInfo[], b: TabInfo[]): boolean {
  return (
    a.length === b.length &&
    a.every((tab, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        tab.url === other.url &&
        tab.title === other.title &&
        tab.pinned === other.pinned &&
        tab.favIconUrl === other.favIconUrl
      );
    })
  );
}

function hasSameOrderedUrls(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((url, index) => url === b[index]);
}

function normalizeStoredGroup(group: SavedGroup, index: number): boolean {
  let changed = false;
  const legacyGroup = group as SavedGroup & { customColorHex?: unknown };

  if (typeof group.title !== "string") {
    group.title = "";
    changed = true;
  }

  if (!group.color) {
    group.color = "grey";
    changed = true;
  }

  if ("customColorHex" in legacyGroup) {
    delete legacyGroup.customColorHex;
    changed = true;
  }

  if (!Array.isArray(group.tabs)) {
    group.tabs = [];
    changed = true;
  }

  if (typeof group.windowCount !== "number" || Number.isNaN(group.windowCount)) {
    group.windowCount = 1;
    changed = true;
  }

  if (typeof group.savedAt !== "number" || Number.isNaN(group.savedAt)) {
    group.savedAt = Date.now();
    changed = true;
  }

  if (typeof group.sortOrder !== "number" || Number.isNaN(group.sortOrder)) {
    group.sortOrder = index;
    changed = true;
  }

  if (group.isLive && group.liveGroupId === undefined) {
    group.isLive = false;
    group.liveWindowId = undefined;
    changed = true;
  }

  if (typeof group.nativeParityDesired !== "boolean") {
    // Default to true so legacy saved groups stay mirrored into Chrome.
    // Explicit Close actions persist `false` and are respected.
    group.nativeParityDesired = group.tabs.length > 0;
    changed = true;
  }

  if (group.tabs.length === 0 && group.nativeParityDesired) {
    group.nativeParityDesired = false;
    changed = true;
  }

  const nextFingerprint = buildFingerprint(group.title, group.color, group.tabs);
  if (
    !group.lastNativeFingerprint ||
    !hasSameOrderedUrls(group.lastNativeFingerprint.orderedUrls, nextFingerprint.orderedUrls) ||
    group.lastNativeFingerprint.title !== nextFingerprint.title ||
    group.lastNativeFingerprint.color !== nextFingerprint.color ||
    group.lastNativeFingerprint.tabCount !== nextFingerprint.tabCount
  ) {
    group.lastNativeFingerprint = nextFingerprint;
    changed = true;
  }

  const nextSyncState = getNativeSyncState(group);
  if (group.nativeSyncState !== nextSyncState) {
    group.nativeSyncState = nextSyncState;
    changed = true;
  }

  return changed;
}

async function getNativeGroupSnapshotById(
  nativeGroupId: number,
): Promise<NativeGroupSnapshot | undefined> {
  try {
    const nativeGroup = await chrome.tabGroups.get(nativeGroupId);
    const tabs = await getTabsInGroup(nativeGroupId);
    if (tabs.length === 0) {
      return undefined;
    }

    return {
      nativeGroup,
      tabs: tabs.map(toTabInfo),
    };
  } catch {
    return undefined;
  }
}

async function createLiveNativeGroupFromSavedGroup(
  group: SavedGroup,
  options?: { focused?: boolean; state?: chrome.windows.WindowState },
): Promise<{ nativeGroupId: number; windowId: number }> {
  if (group.tabs.length === 0) {
    throw new Error("Group has no tabs");
  }

  const createdWindow = await chrome.windows.create({
    url: group.tabs.map((tab) => tab.url),
    focused: options?.focused ?? true,
    state: options?.state,
  });

  const windowId = createdWindow.id;
  if (windowId === undefined) {
    throw new Error("Failed to create window for group");
  }

  const createdTabs = (await chrome.tabs.query({ windowId }))
    .filter((tab) => tab.id !== undefined)
    .sort((a, b) => a.index - b.index);
  const tabIds = createdTabs.map((tab) => tab.id!);

  const nativeGroupId = await createNativeGroup(tabIds, windowId);
  await updateNativeGroup(nativeGroupId, {
    title: group.title,
    color: group.color,
  });

  return { nativeGroupId, windowId };
}

async function getNativeGroupSnapshots(): Promise<NativeGroupSnapshot[]> {
  const nativeGroups = await chrome.tabGroups.query({});
  const dashboardPrefix = chrome.runtime.getURL("");

  const snapshots = await Promise.all(
    nativeGroups.map(async (nativeGroup) => {
      const tabs = await chrome.tabs.query({ groupId: nativeGroup.id });
      const tabInfos: TabInfo[] = tabs
        .filter((tab) => !tab.url?.startsWith(dashboardPrefix))
        .sort((a, b) => a.index - b.index)
        .map((tab) => ({
          url: tab.url ?? "",
          title: tab.title ?? "",
          favIconUrl: tab.favIconUrl,
          pinned: tab.pinned ?? false,
        }));

      return { nativeGroup, tabs: tabInfos };
    }),
  );

  return snapshots.filter((snapshot) => snapshot.tabs.length > 0);
}

function applyNativeSnapshotToGroup(
  group: SavedGroup,
  snapshot: NativeGroupSnapshot,
): boolean {
  let changed = false;
  const nextTitle = snapshot.nativeGroup.title?.trim() ?? "";
  const nextColor = snapshot.nativeGroup.color as GroupColor;

  if (group.title !== nextTitle) {
    group.title = nextTitle;
    changed = true;
  }

  if (group.color !== nextColor) {
    group.color = nextColor;
    changed = true;
  }

  if (!isSameTabSnapshot(group.tabs, snapshot.tabs)) {
    group.tabs = snapshot.tabs.map(toTabInfo);
    changed = true;
  }

  if (group.windowCount !== 1) {
    group.windowCount = 1;
    changed = true;
  }

  if (!group.isLive) {
    group.isLive = true;
    changed = true;
  }

  if (!group.nativeParityDesired) {
    group.nativeParityDesired = true;
    changed = true;
  }

  if (group.liveGroupId !== snapshot.nativeGroup.id) {
    group.liveGroupId = snapshot.nativeGroup.id;
    changed = true;
  }

  if (group.liveWindowId !== snapshot.nativeGroup.windowId) {
    group.liveWindowId = snapshot.nativeGroup.windowId;
    changed = true;
  }

  const previousSyncState = group.nativeSyncState;
  const previousFingerprint = group.lastNativeFingerprint;
  finalizeGroupState(group);
  if (previousSyncState !== group.nativeSyncState) {
    changed = true;
  }
  if (
    previousFingerprint === undefined ||
    previousFingerprint.title !== group.lastNativeFingerprint?.title ||
    previousFingerprint.color !== group.lastNativeFingerprint?.color ||
    previousFingerprint.tabCount !== group.lastNativeFingerprint?.tabCount ||
    !hasSameOrderedUrls(
      previousFingerprint.orderedUrls,
      group.lastNativeFingerprint?.orderedUrls ?? [],
    )
  ) {
    changed = true;
  }

  return changed;
}

function scoreReconnectCandidate(
  group: SavedGroup,
  snapshot: NativeGroupSnapshot,
): number {
  const snapshotTitle = snapshot.nativeGroup.title?.trim() ?? "";
  const snapshotColor = snapshot.nativeGroup.color as GroupColor;
  const snapshotUrls = snapshot.tabs.map((tab) => tab.url);
  const fingerprint = group.lastNativeFingerprint;

  let score = 0;

  if (hasSameOrderedUrls(group.tabs.map((tab) => tab.url), snapshotUrls)) {
    score += 8;
  }

  if (fingerprint && hasSameOrderedUrls(fingerprint.orderedUrls, snapshotUrls)) {
    score += 10;
  }

  if (group.title === snapshotTitle) {
    score += 6;
  }

  if (fingerprint?.title === snapshotTitle) {
    score += 4;
  }

  if (group.color === snapshotColor) {
    score += 4;
  }

  if (fingerprint?.color === snapshotColor) {
    score += 3;
  }

  if (fingerprint?.tabCount === snapshot.tabs.length) {
    score += 2;
  }

  return score;
}

function findReconnectCandidate(
  groups: SavedGroup[],
  snapshot: NativeGroupSnapshot,
  claimedGroupIds: Set<string>,
): SavedGroup | undefined {
  const candidates = groups.filter(
    (group) =>
      !claimedGroupIds.has(group.id) &&
      !group.isLive &&
      hasSameOrderedUrls(
        group.lastNativeFingerprint?.orderedUrls ?? group.tabs.map((tab) => tab.url),
        snapshot.tabs.map((tab) => tab.url),
      ),
  );

  if (candidates.length === 0) {
    return undefined;
  }

  return candidates
    .map((group) => ({ group, score: scoreReconnectCandidate(group, snapshot) }))
    .sort((a, b) => b.score - a.score || b.group.savedAt - a.group.savedAt)[0]?.group;
}


let reconcileTimer: ReturnType<typeof setTimeout> | undefined;
let reconcileInFlight: Promise<void> | null = null;
let reconcileQueued = false;
let nativeMutationDepth = 0;
let reconcilePendingWhileMuted = false;

async function withNativeMutation<T>(task: () => Promise<T>): Promise<T> {
  nativeMutationDepth += 1;
  try {
    return await task();
  } finally {
    nativeMutationDepth -= 1;
    if (nativeMutationDepth === 0 && reconcilePendingWhileMuted) {
      reconcilePendingWhileMuted = false;
      scheduleNativeParityReconcile();
    }
  }
}

async function closeTemporaryGroup(group: SavedGroup, liveGroupId: number): Promise<void> {
  try {
    const liveSnapshot = await getNativeGroupSnapshotById(liveGroupId);
    if (liveSnapshot) {
      group.tabs = liveSnapshot.tabs.map(toTabInfo);
    }
  } catch {
    // Best effort before closing the temporary group.
  }

  try {
    await closeTabsInGroup(liveGroupId);
  } catch {
    // Best effort to restore the saved-only state.
  }

  setSavedOnlyState(group, false);
}

async function ensureGroupLiveForOperation(group: SavedGroup): Promise<LiveGroupHandle> {
  if (group.isLive && group.liveGroupId !== undefined && group.liveWindowId !== undefined) {
    return {
      nativeGroupId: group.liveGroupId,
      windowId: group.liveWindowId,
      wasTemporary: false,
    };
  }

  // Open tabs in the current window instead of creating a new one
  const currentWindow = await chrome.windows.getLastFocused({
    windowTypes: ["normal"],
  });
  const windowId = currentWindow.id!;

  const tabIds: number[] = [];
  for (const tab of group.tabs) {
    const created = await chrome.tabs.create({
      url: tab.url,
      windowId,
      active: false,
    });
    if (created.id) tabIds.push(created.id);
  }

  if (tabIds.length === 0) {
    throw new Error("Failed to create tabs for group operation");
  }

  const nativeGroupId = await createNativeGroup(tabIds, windowId);
  await updateNativeGroup(nativeGroupId, {
    title: group.title,
    color: group.color,
  });

  group.isLive = true;
  group.liveGroupId = nativeGroupId;
  group.liveWindowId = windowId;
  group.nativeParityDesired = true;
  finalizeGroupState(group);

  return {
    nativeGroupId,
    windowId,
    wasTemporary: true,
  };
}

async function moveTabIntoNativeGroup(
  tabId: number,
  targetGroupId: number,
): Promise<void> {
  const [tab, targetGroup, targetTabs] = await Promise.all([
    chrome.tabs.get(tabId),
    chrome.tabGroups.get(targetGroupId),
    chrome.tabs.query({ groupId: targetGroupId }),
  ]);
  const sortedTargetTabs = targetTabs.sort((a, b) => a.index - b.index);
  const insertIndex =
    sortedTargetTabs.length === 0
      ? 0
      : sortedTargetTabs[sortedTargetTabs.length - 1].index + 1;

  if (tab.windowId !== targetGroup.windowId) {
    await chrome.tabs.move(tabId, {
      windowId: targetGroup.windowId,
      index: insertIndex,
    });
  } else {
    await chrome.tabs.move(tabId, { index: insertIndex });
  }

  await chrome.tabs.group({
    groupId: targetGroupId,
    tabIds: [tabId],
  });
}

function reorderArray<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const nextItems = [...items];
  const [item] = nextItems.splice(fromIndex, 1);
  nextItems.splice(toIndex, 0, item);
  return nextItems;
}

async function refreshGroupFromNative(group: SavedGroup): Promise<boolean> {
  if (!group.isLive || group.liveGroupId === undefined) {
    return false;
  }

  const snapshot = await getNativeGroupSnapshotById(group.liveGroupId);
  if (!snapshot) {
    setSavedOnlyState(group, group.nativeParityDesired);
    return true;
  }

  return applyNativeSnapshotToGroup(group, snapshot);
}

function createSavedGroupFromSnapshot(
  snapshot: NativeGroupSnapshot,
  sortOrder: number,
): SavedGroup {
  const title = snapshot.nativeGroup.title?.trim() ?? "";
  const color = snapshot.nativeGroup.color as GroupColor;
  const tabs = snapshot.tabs.map(toTabInfo);

  return {
    id: generateId(),
    title,
    color,
    tabs,
    windowCount: 1,
    savedAt: Date.now(),
    isLive: true,
    liveGroupId: snapshot.nativeGroup.id,
    liveWindowId: snapshot.nativeGroup.windowId,
    sortOrder,
    nativeParityDesired: true,
    nativeSyncState: "live",
    lastNativeFingerprint: buildFingerprint(title, color, tabs),
  };
}

async function reconcileNativeGroups(): Promise<void> {
  const nativeSnapshots = await getNativeGroupSnapshots();
  const groups = await getSavedGroups();
  const nativeSnapshotsById = new Map(
    nativeSnapshots.map((snapshot) => [snapshot.nativeGroup.id, snapshot]),
  );
  const existingNativeIds = new Set(nativeSnapshotsById.keys());
  const usedNativeIds = new Set<number>();
  const claimedGroupIds = new Set<string>();

  let changed = false;

  groups.forEach((group, index) => {
    if (normalizeStoredGroup(group, index)) {
      changed = true;
    }
  });

  for (const group of groups) {
    if (!group.isLive || group.liveGroupId === undefined) {
      continue;
    }

    const snapshot = nativeSnapshotsById.get(group.liveGroupId);
    if (!snapshot || usedNativeIds.has(group.liveGroupId)) {
      setSavedOnlyState(group, group.nativeParityDesired);
      changed = true;
      continue;
    }

    usedNativeIds.add(group.liveGroupId);
    claimedGroupIds.add(group.id);
    if (applyNativeSnapshotToGroup(group, snapshot)) {
      changed = true;
    }
  }

  for (const snapshot of nativeSnapshots) {
    const nativeGroupId = snapshot.nativeGroup.id;
    if (usedNativeIds.has(nativeGroupId)) {
      continue;
    }

    const reconnectTarget = findReconnectCandidate(
      groups,
      snapshot,
      claimedGroupIds,
    );

    if (reconnectTarget) {
      claimedGroupIds.add(reconnectTarget.id);
      usedNativeIds.add(nativeGroupId);
      if (applyNativeSnapshotToGroup(reconnectTarget, snapshot)) {
        changed = true;
      }
      continue;
    }

    groups.push(createSavedGroupFromSnapshot(snapshot, groups.length));
    usedNativeIds.add(nativeGroupId);
    changed = true;
  }

  for (const group of groups) {
    if (
      group.isLive &&
      group.liveGroupId !== undefined &&
      !existingNativeIds.has(group.liveGroupId)
    ) {
      setSavedOnlyState(group, group.nativeParityDesired);
      changed = true;
    }
  }

  for (const group of groups) {
    if (
      !group.isLive &&
      group.nativeParityDesired &&
      group.tabs.length > 0
    ) {
      group.nativeSyncState = "needs_repair";
      changed = true;

      try {
        const { nativeGroupId, windowId } = await createLiveNativeGroupFromSavedGroup(
          group,
          {
            focused: false,
            state: chrome.windows.WindowState.MINIMIZED,
          },
        );
        const snapshot =
          (await getNativeGroupSnapshotById(nativeGroupId)) ?? {
            nativeGroup: await chrome.tabGroups.get(nativeGroupId),
            tabs: group.tabs.map(toTabInfo),
          };

        group.isLive = true;
        group.liveGroupId = nativeGroupId;
        group.liveWindowId = windowId;
        if (applyNativeSnapshotToGroup(group, snapshot)) {
          changed = true;
        }
      } catch (error) {
        console.error("TabGroup++ native parity repair failed:", group.title, error);
        finalizeGroupState(group);
      }
    }
  }

  groups.sort((a, b) => a.sortOrder - b.sortOrder);
  groups.forEach((group, index) => {
    if (group.sortOrder !== index) {
      group.sortOrder = index;
      changed = true;
    }
  });

  if (changed) {
    await setSavedGroups(groups);
  }
}

async function runReconciler(): Promise<void> {
  if (reconcileInFlight) {
    reconcileQueued = true;
    await reconcileInFlight;
    return;
  }

  reconcileInFlight = (async () => {
    do {
      reconcileQueued = false;
      await reconcileNativeGroups();
    } while (reconcileQueued);
  })().finally(() => {
    reconcileInFlight = null;
  });

  await reconcileInFlight;
}

export function scheduleNativeParityReconcile(delayMs = 150): void {
  if (nativeMutationDepth > 0) {
    reconcilePendingWhileMuted = true;
    return;
  }

  if (reconcileTimer) {
    clearTimeout(reconcileTimer);
  }

  reconcileTimer = setTimeout(() => {
    reconcileTimer = undefined;
    void runReconciler();
  }, delayMs);
}

export async function runNativeParityRepair(): Promise<void> {
  if (reconcileTimer) {
    clearTimeout(reconcileTimer);
    reconcileTimer = undefined;
  }
  await runReconciler();
}

/** Get all saved groups sorted by sortOrder */
export async function getAllSavedGroups(): Promise<SavedGroup[]> {
  await runNativeParityRepair();
  const groups = await getSavedGroups();
  return groups.sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Get a single saved group by its stable ID */
export async function getSavedGroupById(
  groupId: string,
): Promise<SavedGroup | undefined> {
  const groups = await getSavedGroups();
  return groups.find((group) => group.id === groupId);
}

/** Save all ungrouped tabs in the current window as a new group */
export async function saveUngroupedTabs(
  userTitle?: string,
  userColor?: GroupColor,
): Promise<SavedGroup> {
  return withNativeMutation(async () => {
    const session = await getCurrentSession();
    if (session.tabs.length === 0) {
      throw new Error("No ungrouped tabs to save");
    }

    const currentWindow = await chrome.windows.getCurrent();
    const windowTabs = session.tabs.filter(
      (tab) => tab.windowId === currentWindow.id,
    );

    if (windowTabs.length === 0) {
      throw new Error("No ungrouped tabs in the current window");
    }

    const tabInfos: TabInfo[] = windowTabs.map((tab) => ({
      url: tab.url,
      title: tab.title,
      favIconUrl: tab.favIconUrl,
      pinned: tab.pinned,
    }));

    const title = userTitle ?? await generateGroupName(tabInfos);
    const color: GroupColor = userColor ?? "blue";
    const tabIds = windowTabs.map((tab) => tab.id);
    const nativeGroupId = await createNativeGroup(tabIds, currentWindow.id);
    await updateNativeGroup(nativeGroupId, { title, color });

    const snapshot = await getNativeGroupSnapshotById(nativeGroupId);
    const groups = await getSavedGroups();
    const newGroup =
      snapshot !== undefined
        ? createSavedGroupFromSnapshot(snapshot, groups.length)
        : ({
            id: generateId(),
            title,
            color,
            tabs: tabInfos,
            windowCount: 1,
            savedAt: Date.now(),
            isLive: true,
            liveGroupId: nativeGroupId,
            liveWindowId: currentWindow.id,
            sortOrder: groups.length,
            nativeParityDesired: true,
            nativeSyncState: "live",
            lastNativeFingerprint: buildFingerprint(title, color, tabInfos),
          } satisfies SavedGroup);

    groups.push(newGroup);
    await setSavedGroups(groups);
    return newGroup;
  });
}

/** Close a live Chrome group but keep its saved snapshot in the extension */
export async function closeGroup(groupId: string): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) {
      throw new Error("Group not found");
    }

    normalizeStoredGroup(group, groups.indexOf(group));

    if (group.isLive && group.liveGroupId !== undefined) {
      const snapshot = await getNativeGroupSnapshotById(group.liveGroupId);
      if (snapshot) {
        group.tabs = snapshot.tabs.map(toTabInfo);
      }

      try {
        await closeTabsInGroup(group.liveGroupId);
      } catch {
        // Keep the saved snapshot even if close partially fails.
      }
    }

    setSavedOnlyState(group, false);
    await setSavedGroups(groups);
  });
}

/** Reopen a saved group's tabs in a new window */
export async function openGroup(groupId: string): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) {
      throw new Error("Group not found");
    }
    if (group.tabs.length === 0) {
      throw new Error("Group has no tabs");
    }

    // Open tabs in the last-focused normal window instead of creating a new one
    const currentWindow = await chrome.windows.getLastFocused({
      windowTypes: ["normal"],
    });
    const windowId = currentWindow.id!;

    // Create tabs in the existing window
    const tabIds: number[] = [];
    for (const tab of group.tabs) {
      const created = await chrome.tabs.create({
        url: tab.url,
        windowId,
        active: false,
      });
      if (created.id) tabIds.push(created.id);
    }

    if (tabIds.length === 0) {
      throw new Error("Failed to create any tabs");
    }

    // Group them and apply metadata
    const nativeGroupId = await createNativeGroup(tabIds, windowId);
    await updateNativeGroup(nativeGroupId, {
      title: group.title,
      color: group.color,
    });

    group.isLive = true;
    group.liveGroupId = nativeGroupId;
    group.liveWindowId = windowId;
    group.nativeParityDesired = true;

    const snapshot = await getNativeGroupSnapshotById(nativeGroupId);
    if (snapshot) {
      applyNativeSnapshotToGroup(group, snapshot);
    } else {
      finalizeGroupState(group);
    }

    await setSavedGroups(groups);
  });
}

/** Focus an already-live group in Chrome */
export async function focusGroup(groupId: string): Promise<void> {
  const groups = await getSavedGroups();
  const group = groups.find((entry) => entry.id === groupId);
  if (!group) {
    throw new Error("Group not found");
  }

  if (!group.isLive || group.liveGroupId === undefined) {
    throw new Error("Group is not currently open");
  }

  await focusNativeGroup(group.liveGroupId);
}

/** Permanently delete a saved group */
export async function deleteSavedGroup(groupId: string): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);

    if (group?.isLive && group.liveGroupId !== undefined) {
      try {
        await closeTabsInGroup(group.liveGroupId);
      } catch {
        // Best effort on delete.
      }
    }

    const filtered = groups.filter((entry) => entry.id !== groupId);
    filtered.forEach((entry, index) => {
      entry.sortOrder = index;
    });
    await setSavedGroups(filtered);
  });
}

/** Rename a saved group (and its live native group if applicable) */
export async function renameGroup(
  groupId: string,
  title: string,
): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) {
      throw new Error("Group not found");
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      throw new Error("Group title cannot be empty");
    }

    if (group.isLive && group.liveGroupId !== undefined) {
      await updateNativeGroup(group.liveGroupId, { title: trimmedTitle });
      const refreshed = await refreshGroupFromNative(group);
      if (!refreshed) {
        group.title = trimmedTitle;
        finalizeGroupState(group);
      }
    } else {
      group.title = trimmedTitle;
      finalizeGroupState(group);
    }

    await setSavedGroups(groups);
  });
}

/** Change a saved group's color (and its live native group if applicable) */
export async function recolorGroup(
  groupId: string,
  color: GroupColor,
): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) {
      throw new Error("Group not found");
    }

    if (group.isLive && group.liveGroupId !== undefined) {
      await updateNativeGroup(group.liveGroupId, { color });
      const refreshed = await refreshGroupFromNative(group);
      if (!refreshed) {
        group.color = color;
        finalizeGroupState(group);
      }
    } else {
      group.color = color;
      finalizeGroupState(group);
    }

    await setSavedGroups(groups);
  });
}

/** Reorder saved groups by providing the new order of IDs */
export async function reorderGroups(orderedIds: string[]): Promise<void> {
  const groups = await getSavedGroups();
  const idToGroup = new Map(groups.map((group) => [group.id, group]));

  const reordered: SavedGroup[] = [];
  for (const id of orderedIds) {
    const group = idToGroup.get(id);
    if (group) {
      group.sortOrder = reordered.length;
      reordered.push(group);
    }
  }

  for (const group of groups) {
    if (!orderedIds.includes(group.id)) {
      group.sortOrder = reordered.length;
      reordered.push(group);
    }
  }

  await setSavedGroups(reordered);
}

/** Move a tab from one saved group to another */
export async function moveTabToGroup(
  tabIndex: number,
  fromGroupId: string,
  toGroupId: string,
): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const fromGroup = groups.find((group) => group.id === fromGroupId);
    const toGroup = groups.find((group) => group.id === toGroupId);
    if (!fromGroup || !toGroup) {
      throw new Error("Group not found");
    }
    if (fromGroupId === toGroupId) {
      return;
    }
    if (tabIndex < 0 || tabIndex >= fromGroup.tabs.length) {
      throw new Error("Invalid tab index");
    }

    const fromHandle = await ensureGroupLiveForOperation(fromGroup);
    const toHandle = await ensureGroupLiveForOperation(toGroup);

    const liveSourceTabs = await getTabsInGroup(fromHandle.nativeGroupId);
    const liveTab = liveSourceTabs[tabIndex];
    if (!liveTab?.id) {
      throw new Error("Live tab not found");
    }

    await moveTabIntoNativeGroup(liveTab.id, toHandle.nativeGroupId);

    const [sourceSnapshot, targetSnapshot] = await Promise.all([
      getNativeGroupSnapshotById(fromHandle.nativeGroupId),
      getNativeGroupSnapshotById(toHandle.nativeGroupId),
    ]);

    if (sourceSnapshot) {
      applyNativeSnapshotToGroup(fromGroup, sourceSnapshot);
    } else {
      fromGroup.tabs = fromGroup.tabs.filter((_, index) => index !== tabIndex);
      setSavedOnlyState(fromGroup, fromGroup.tabs.length > 0 ? fromGroup.nativeParityDesired : false);
    }

    if (targetSnapshot) {
      applyNativeSnapshotToGroup(toGroup, targetSnapshot);
    } else {
      throw new Error("Target group was not found after moving the tab");
    }

    if (fromHandle.wasTemporary) {
      await closeTemporaryGroup(fromGroup, fromHandle.nativeGroupId);
    }

    if (toHandle.wasTemporary) {
      await closeTemporaryGroup(toGroup, toHandle.nativeGroupId);
    }

    if (fromGroup.tabs.length === 0) {
      setSavedOnlyState(fromGroup, false);
    }

    await setSavedGroups(groups);
  });
}

/** Reorder tabs within the same group */
export async function reorderTabsInGroup(
  groupId: string,
  fromIndex: number,
  toIndex: number,
): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) {
      throw new Error("Group not found");
    }

    if (
      fromIndex < 0 ||
      fromIndex >= group.tabs.length ||
      toIndex < 0 ||
      toIndex >= group.tabs.length
    ) {
      throw new Error("Invalid tab index");
    }

    if (fromIndex === toIndex) {
      return;
    }

    const reorderedTabs = reorderArray(group.tabs, fromIndex, toIndex);

    if (group.isLive && group.liveGroupId !== undefined) {
      const liveTabs = await getTabsInGroup(group.liveGroupId);
      const liveTab = liveTabs[fromIndex];
      if (!liveTab?.id) {
        throw new Error("Live tab not found");
      }

      // chrome.tabs.move uses absolute window-level index.
      // To move within a group: if moving forward, use target's index;
      // if moving backward, use target's index (the shift is handled by Chrome
      // since the source tab is removed first then reinserted).
      const targetTab = liveTabs[toIndex];
      if (!targetTab) {
        throw new Error("Target tab not found");
      }

      // When moving forward (fromIndex < toIndex), after the source tab
      // is removed, everything shifts left, so we need the target's
      // current index. When moving backward, we need the target's index.
      // Chrome handles this correctly — just use the target tab's absolute index.
      let moveToIndex: number;
      if (fromIndex < toIndex) {
        // Moving down: place after the target tab
        moveToIndex = targetTab.index;
      } else {
        // Moving up: place before the target tab
        moveToIndex = targetTab.index;
      }

      await chrome.tabs.move(liveTab.id, { index: moveToIndex });
      group.tabs = reorderedTabs;
      finalizeGroupState(group);
      await delay(100);

      const snapshot = await getNativeGroupSnapshotById(group.liveGroupId);
      if (snapshot) {
        applyNativeSnapshotToGroup(group, snapshot);
      } else {
        group.tabs = reorderedTabs;
        setSavedOnlyState(group, group.nativeParityDesired);
      }
    } else {
      group.tabs = reorderedTabs;
      finalizeGroupState(group);
    }

    await setSavedGroups(groups);
  });
}

/** Remove a single tab from a saved group */
export async function removeTabFromGroup(
  groupId: string,
  tabIndex: number,
): Promise<void> {
  await withNativeMutation(async () => {
    const groups = await getSavedGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) {
      throw new Error("Group not found");
    }
    if (tabIndex < 0 || tabIndex >= group.tabs.length) {
      throw new Error("Invalid tab index");
    }

    if (group.isLive && group.liveGroupId !== undefined) {
      const liveTabs = await getTabsInGroup(group.liveGroupId);
      const liveTab = liveTabs[tabIndex];

      if (liveTab?.id !== undefined) {
        await ungroupTab(liveTab.id);
      }

      const snapshot = await getNativeGroupSnapshotById(group.liveGroupId);
      if (snapshot) {
        applyNativeSnapshotToGroup(group, snapshot);
      } else {
        group.tabs.splice(tabIndex, 1);
        setSavedOnlyState(group, group.tabs.length > 0 ? group.nativeParityDesired : false);
      }
    } else {
      group.tabs.splice(tabIndex, 1);
      if (group.tabs.length === 0) {
        group.nativeParityDesired = false;
      }
      finalizeGroupState(group);
    }

    if (group.tabs.length === 0) {
      setSavedOnlyState(group, false);
    }

    await setSavedGroups(groups);
  });
}

/** Create a group from highlighted (selected) tabs in the current window */
export async function createGroupFromHighlighted(): Promise<SavedGroup> {
  return withNativeMutation(async () => {
    const highlightedTabs = await getHighlightedTabs();
    if (highlightedTabs.length === 0) {
      throw new Error("No tabs selected");
    }

    const tabInfos: TabInfo[] = highlightedTabs.map((tab) => ({
      url: tab.url,
      title: tab.title,
      favIconUrl: tab.favIconUrl,
      pinned: tab.pinned,
    }));

    const title = await generateGroupName(tabInfos);
    const tabIds = highlightedTabs.map((tab) => tab.id);
    const nativeGroupId = await createNativeGroup(tabIds);
    await updateNativeGroup(nativeGroupId, { title, color: "blue" });

    const snapshot = await getNativeGroupSnapshotById(nativeGroupId);
    const groups = await getSavedGroups();
    const newGroup =
      snapshot !== undefined
        ? createSavedGroupFromSnapshot(snapshot, groups.length)
        : ({
            id: generateId(),
            title,
            color: "blue",
            tabs: tabInfos,
            windowCount: 1,
            savedAt: Date.now(),
            isLive: true,
            liveGroupId: nativeGroupId,
            liveWindowId: highlightedTabs[0].windowId,
            sortOrder: groups.length,
            nativeParityDesired: true,
            nativeSyncState: "live",
            lastNativeFingerprint: buildFingerprint(title, "blue", tabInfos),
          } satisfies SavedGroup);

    groups.push(newGroup);
    await setSavedGroups(groups);
    return newGroup;
  });
}

/**
 * One Tab: save & close all groups, group remaining ungrouped tabs,
 * then close everything except the active tab and the dashboard.
 */
export async function oneTab(): Promise<void> {
  await withNativeMutation(async () => {
    const dashboardUrl = chrome.runtime.getURL("");

    // 1. Close all live saved groups (snapshot + close tabs)
    const groups = await getSavedGroups();
    for (const group of groups) {
      if (group.isLive && group.liveGroupId !== undefined) {
        try {
          await closeGroup(group.id);
        } catch {
          // Best effort — continue with other groups
        }
      }
    }

    // 2. Get all remaining tabs across all normal windows
    const windows = await chrome.windows.getAll({
      populate: true,
      windowTypes: ["normal"],
    });

    const allTabs = windows
      .filter((w) => !w.incognito)
      .flatMap((w) => w.tabs ?? []);

    // Find the active tab in the focused window
    const focusedWindow = windows.find((w) => w.focused);
    const activeTab = allTabs.find(
      (t) => t.active && t.windowId === focusedWindow?.id,
    );

    // Separate: dashboard tabs, active tab, and everything else
    const tabsToGroup: chrome.tabs.Tab[] = [];
    for (const tab of allTabs) {
      if (!tab.id) continue;
      if (tab.url?.startsWith(dashboardUrl)) continue;
      if (activeTab && tab.id === activeTab.id) continue;
      if (tab.pinned) continue;
      tabsToGroup.push(tab);
    }

    if (tabsToGroup.length > 0) {
      // 3. Save these remaining tabs as a new group
      const tabInfos: TabInfo[] = tabsToGroup.map((t) => ({
        url: t.url ?? "",
        title: t.title ?? "",
        favIconUrl: t.favIconUrl,
        pinned: false,
      }));

      const title = await generateGroupName(tabInfos);
      const updatedGroups = await getSavedGroups();

      const newGroup: SavedGroup = {
        id: generateId(),
        title,
        color: "grey",
        tabs: tabInfos,
        windowCount: 1,
        savedAt: Date.now(),
        isLive: false,
        liveGroupId: undefined,
        liveWindowId: undefined,
        sortOrder: updatedGroups.length,
        nativeParityDesired: false,
        nativeSyncState: "saved_only",
        lastNativeFingerprint: buildFingerprint(title, "grey", tabInfos),
      };

      updatedGroups.push(newGroup);
      await setSavedGroups(updatedGroups);

      // 4. Close these tabs
      const tabIdsToClose = tabsToGroup.map((t) => t.id!);
      try {
        await chrome.tabs.remove(tabIdsToClose);
      } catch {
        // Best effort
      }
    }
  });
}
