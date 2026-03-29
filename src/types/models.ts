export type GroupColor =
  | "grey"
  | "blue"
  | "red"
  | "yellow"
  | "green"
  | "pink"
  | "purple"
  | "cyan"
  | "orange";

export type NativeSyncState = "live" | "saved_only" | "needs_repair";

export interface NativeFingerprint {
  orderedUrls: string[];
  title: string;
  color: GroupColor;
  tabCount: number;
}

/** Essential tab info used for both live and saved tabs */
export interface TabInfo {
  url: string;
  title: string;
  favIconUrl?: string;
  pinned: boolean;
}

/** A live tab currently open in the browser */
export interface LiveTabInfo extends TabInfo {
  id: number;
  index: number;
  active: boolean;
  windowId: number;
  groupId: number;
}

/** A saved group persisted in chrome.storage.local */
export interface SavedGroup {
  /** Stable UUID — survives browser restarts */
  id: string;
  title: string;
  color: GroupColor;
  tabs: TabInfo[];
  windowCount: number;
  savedAt: number;
  /** true when this group's tabs are currently open in the browser */
  isLive: boolean;
  /** Ephemeral Chrome groupId — only valid when isLive is true */
  liveGroupId?: number;
  /** Which window the live group is in */
  liveWindowId?: number;
  /** For drag-and-drop reordering in the sidebar */
  sortOrder: number;
  /** Whether this group should currently exist as a live native Chrome group */
  nativeParityDesired: boolean;
  /** Current parity state shown in the UI and used by the reconciler */
  nativeSyncState: NativeSyncState;
  /** Last known native identity hints used for reconnect heuristics */
  lastNativeFingerprint?: NativeFingerprint;
}

/** Current session = ungrouped tabs across all normal windows */
export interface CurrentSession {
  windowCount: number;
  tabCount: number;
  tabs: LiveTabInfo[];
}
