import type { ExtensionMessage, MessageResponse } from "../types/messages";
import { getCurrentSession } from "./tab-group-service";
import {
  getAllSavedGroups,
  getSavedGroupById,
  saveUngroupedTabs,
  closeGroup,
  openGroup,
  focusGroup,
  deleteSavedGroup,
  renameGroup,
  recolorGroup,
  reorderGroups,
  moveTabToGroup,
  removeTabFromGroup,
  reorderTabsInGroup,
  createGroupFromHighlighted,
  oneTab,
  runNativeParityRepair,
} from "./saved-groups-service";

export async function handleMessage(
  msg: ExtensionMessage,
): Promise<MessageResponse<unknown>> {
  try {
    switch (msg.type) {
      case "GET_CURRENT_SESSION":
        return { ok: true, data: await getCurrentSession() };

      case "GET_ALL_SAVED_GROUPS":
        return { ok: true, data: await getAllSavedGroups() };

      case "GET_SAVED_GROUP_DETAILS": {
        const group = await getSavedGroupById(msg.payload.groupId);
        if (!group) return { ok: false, error: "Group not found" };
        return { ok: true, data: group };
      }

      case "SAVE_UNGROUPED_TABS":
        return { ok: true, data: await saveUngroupedTabs() };

      case "CLOSE_GROUP":
        await closeGroup(msg.payload.groupId);
        return { ok: true, data: undefined };

      case "OPEN_GROUP":
        await openGroup(msg.payload.groupId);
        return { ok: true, data: undefined };

      case "FOCUS_GROUP":
        await focusGroup(msg.payload.groupId);
        return { ok: true, data: undefined };

      case "DELETE_SAVED_GROUP":
        await deleteSavedGroup(msg.payload.groupId);
        return { ok: true, data: undefined };

      case "RENAME_GROUP":
        await renameGroup(msg.payload.groupId, msg.payload.title);
        return { ok: true, data: undefined };

      case "RECOLOR_GROUP":
        await recolorGroup(msg.payload.groupId, msg.payload.color);
        return { ok: true, data: undefined };

      case "REORDER_GROUPS":
        await reorderGroups(msg.payload.orderedIds);
        return { ok: true, data: undefined };

      case "MOVE_TAB_TO_GROUP":
        await moveTabToGroup(
          msg.payload.tabIndex,
          msg.payload.fromGroupId,
          msg.payload.toGroupId,
        );
        return { ok: true, data: undefined };

      case "REMOVE_TAB_FROM_GROUP":
        await removeTabFromGroup(msg.payload.groupId, msg.payload.tabIndex);
        return { ok: true, data: undefined };

      case "REORDER_TABS_IN_GROUP":
        await reorderTabsInGroup(
          msg.payload.groupId,
          msg.payload.fromIndex,
          msg.payload.toIndex,
        );
        return { ok: true, data: undefined };

      case "CREATE_GROUP_FROM_HIGHLIGHTED":
        return { ok: true, data: await createGroupFromHighlighted() };

      case "SAVE_UNGROUPED_TABS_WITH_OPTIONS":
        return {
          ok: true,
          data: await saveUngroupedTabs(msg.payload.title, msg.payload.color),
        };

      case "ONE_TAB":
        await oneTab();
        return { ok: true, data: undefined };

      case "RUN_NATIVE_PARITY_REPAIR":
        await runNativeParityRepair();
        return { ok: true, data: undefined };

      default:
        console.error("[TabGroup++] Unknown message type:", (msg as { type: string }).type);
        return { ok: false, error: `Unknown message type: ${(msg as { type: string }).type}` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
