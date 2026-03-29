import type { LiveTabInfo, CurrentSession } from "../types/models";
import { getDashboardUrl } from "../shared/constants";

const dashboardUrl = getDashboardUrl();

function isDashboardTab(tab: chrome.tabs.Tab): boolean {
  return tab.url?.startsWith(dashboardUrl) ?? false;
}

function toLiveTabInfo(tab: chrome.tabs.Tab): LiveTabInfo {
  return {
    id: tab.id!,
    index: tab.index,
    url: tab.url ?? "",
    title: tab.title ?? "",
    favIconUrl: tab.favIconUrl,
    pinned: tab.pinned ?? false,
    active: tab.active ?? false,
    windowId: tab.windowId,
    groupId: tab.groupId ?? chrome.tabGroups.TAB_GROUP_ID_NONE,
  };
}

/** Get all ungrouped tabs across all normal, non-incognito windows */
export async function getCurrentSession(): Promise<CurrentSession> {
  const windows = await chrome.windows.getAll({
    populate: true,
    windowTypes: ["normal"],
  });

  const normalWindows = windows.filter((w) => !w.incognito);
  const ungroupedTabs: LiveTabInfo[] = [];

  for (const win of normalWindows) {
    for (const tab of win.tabs ?? []) {
      if (
        tab.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE &&
        !isDashboardTab(tab)
      ) {
        ungroupedTabs.push(toLiveTabInfo(tab));
      }
    }
  }

  return {
    windowCount: normalWindows.length,
    tabCount: ungroupedTabs.length,
    tabs: ungroupedTabs,
  };
}

/** Get tabs belonging to a specific native Chrome tab group */
export async function getTabsInGroup(groupId: number): Promise<LiveTabInfo[]> {
  const tabs = await chrome.tabs.query({ groupId });
  return tabs
    .filter((t) => !isDashboardTab(t))
    .map(toLiveTabInfo)
    .sort((a, b) => a.index - b.index);
}

/** Create a native Chrome tab group from tab IDs */
export async function createNativeGroup(
  tabIds: number[],
  windowId?: number,
): Promise<number> {
  if (tabIds.length === 0) throw new Error("No tabs to group");
  const ids = tabIds as [number, ...number[]];
  const groupId = await chrome.tabs.group({
    tabIds: ids,
    createProperties: windowId ? { windowId } : undefined,
  });
  return groupId as unknown as number;
}

/** Update a native Chrome tab group's properties */
export async function updateNativeGroup(
  groupId: number,
  props: chrome.tabGroups.UpdateProperties,
): Promise<void> {
  await chrome.tabGroups.update(groupId, props);
}

/** Focus a group: activate its window, expand the group, activate first tab */
export async function focusNativeGroup(groupId: number): Promise<void> {
  const group = await chrome.tabGroups.get(groupId);
  await chrome.windows.update(group.windowId, { focused: true });
  await chrome.tabGroups.update(groupId, { collapsed: false });

  const tabs = await chrome.tabs.query({ groupId });
  if (tabs.length > 0 && tabs[0].id) {
    await chrome.tabs.update(tabs[0].id, { active: true });
  }
}

/** Close all tabs in a group (returns the tab IDs that were closed) */
export async function closeTabsInGroup(groupId: number): Promise<number[]> {
  const tabs = await chrome.tabs.query({ groupId });
  const tabIds = tabs
    .filter((t) => !isDashboardTab(t) && t.id !== undefined)
    .map((t) => t.id!);

  if (tabIds.length > 0) {
    await chrome.tabs.remove(tabIds);
  }
  return tabIds;
}

/** Ungroup tabs (keep them open, remove from group) */
export async function ungroupTabs(groupId: number): Promise<void> {
  const tabs = await chrome.tabs.query({ groupId });
  const tabIds = tabs.filter((t) => t.id !== undefined).map((t) => t.id!);
  if (tabIds.length > 0) {
    await chrome.tabs.ungroup(tabIds as [number, ...number[]]);
  }
}

/** Remove a single tab from its native Chrome group but keep it open */
export async function ungroupTab(tabId: number): Promise<void> {
  await chrome.tabs.ungroup(tabId);
}

/** Get highlighted (selected) tabs in the current window, excluding pinned and dashboard */
export async function getHighlightedTabs(): Promise<LiveTabInfo[]> {
  const tabs = await chrome.tabs.query({
    currentWindow: true,
    highlighted: true,
  });
  return tabs
    .filter((t) => !t.pinned && !isDashboardTab(t))
    .map(toLiveTabInfo);
}
