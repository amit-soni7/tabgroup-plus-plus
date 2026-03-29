import type { GroupColor, SavedGroup, CurrentSession } from "./models";

// ── Request Messages ──

interface GetCurrentSessionMsg {
  type: "GET_CURRENT_SESSION";
}
interface GetAllSavedGroupsMsg {
  type: "GET_ALL_SAVED_GROUPS";
}
interface GetSavedGroupDetailsMsg {
  type: "GET_SAVED_GROUP_DETAILS";
  payload: { groupId: string };
}
interface SaveUngroupedTabsMsg {
  type: "SAVE_UNGROUPED_TABS";
}
interface CloseGroupMsg {
  type: "CLOSE_GROUP";
  payload: { groupId: string };
}
interface OpenGroupMsg {
  type: "OPEN_GROUP";
  payload: { groupId: string };
}
interface FocusGroupMsg {
  type: "FOCUS_GROUP";
  payload: { groupId: string };
}
interface DeleteSavedGroupMsg {
  type: "DELETE_SAVED_GROUP";
  payload: { groupId: string };
}
interface RenameGroupMsg {
  type: "RENAME_GROUP";
  payload: { groupId: string; title: string };
}
interface RecolorGroupMsg {
  type: "RECOLOR_GROUP";
  payload: { groupId: string; color: GroupColor };
}
interface ReorderGroupsMsg {
  type: "REORDER_GROUPS";
  payload: { orderedIds: string[] };
}
interface MoveTabToGroupMsg {
  type: "MOVE_TAB_TO_GROUP";
  payload: { tabIndex: number; fromGroupId: string; toGroupId: string };
}
interface RemoveTabFromGroupMsg {
  type: "REMOVE_TAB_FROM_GROUP";
  payload: { groupId: string; tabIndex: number };
}
interface ReorderTabsInGroupMsg {
  type: "REORDER_TABS_IN_GROUP";
  payload: { groupId: string; fromIndex: number; toIndex: number };
}
interface CreateGroupFromHighlightedMsg {
  type: "CREATE_GROUP_FROM_HIGHLIGHTED";
}
interface SaveUngroupedTabsWithOptionsMsg {
  type: "SAVE_UNGROUPED_TABS_WITH_OPTIONS";
  payload: { title: string; color: GroupColor };
}
interface OneTabMsg {
  type: "ONE_TAB";
}
interface RunNativeParityRepairMsg {
  type: "RUN_NATIVE_PARITY_REPAIR";
}

export type ExtensionMessage =
  | GetCurrentSessionMsg
  | GetAllSavedGroupsMsg
  | GetSavedGroupDetailsMsg
  | SaveUngroupedTabsMsg
  | CloseGroupMsg
  | OpenGroupMsg
  | FocusGroupMsg
  | DeleteSavedGroupMsg
  | RenameGroupMsg
  | RecolorGroupMsg
  | ReorderGroupsMsg
  | MoveTabToGroupMsg
  | RemoveTabFromGroupMsg
  | ReorderTabsInGroupMsg
  | CreateGroupFromHighlightedMsg
  | SaveUngroupedTabsWithOptionsMsg
  | OneTabMsg
  | RunNativeParityRepairMsg;

// ── Response Wrapper ──

export type MessageResponse<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// ── Broadcast from background ──

export interface StateChangedBroadcast {
  type: "STATE_CHANGED";
}

// ── Response type map (for typed sendMessage) ──

export interface MessageResponseMap {
  GET_CURRENT_SESSION: CurrentSession;
  GET_ALL_SAVED_GROUPS: SavedGroup[];
  GET_SAVED_GROUP_DETAILS: SavedGroup;
  SAVE_UNGROUPED_TABS: SavedGroup;
  CLOSE_GROUP: void;
  OPEN_GROUP: void;
  FOCUS_GROUP: void;
  DELETE_SAVED_GROUP: void;
  RENAME_GROUP: void;
  RECOLOR_GROUP: void;
  REORDER_GROUPS: void;
  MOVE_TAB_TO_GROUP: void;
  REMOVE_TAB_FROM_GROUP: void;
  REORDER_TABS_IN_GROUP: void;
  CREATE_GROUP_FROM_HIGHLIGHTED: SavedGroup;
  SAVE_UNGROUPED_TABS_WITH_OPTIONS: SavedGroup;
  ONE_TAB: void;
  RUN_NATIVE_PARITY_REPAIR: void;
}
