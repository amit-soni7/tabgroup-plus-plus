import type { SavedGroup } from "../../types/models";
import { sendMessage } from "../../shared/messaging";
import { useTabGroupContext } from "../context/TabGroupContext";

interface GroupActionsProps {
  group: SavedGroup;
}

export default function GroupActions({ group }: GroupActionsProps) {
  const { refresh, selectGroup } = useTabGroupContext();

  const handleOpen = async () => {
    try {
      await sendMessage({ type: "OPEN_GROUP", payload: { groupId: group.id } });
      await refresh();
    } catch (e) {
      console.error("Failed to open group:", e);
    }
  };

  const handleClose = async () => {
    try {
      await sendMessage({ type: "CLOSE_GROUP", payload: { groupId: group.id } });
      await refresh();
    } catch (e) {
      console.error("Failed to close group:", e);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      group.isLive
        ? `Delete "${group.title || "Untitled Group"}" permanently?\n\nThis will close the live Chrome tab group and remove its saved name, color, and tabs from TabGroup++.`
        : `Delete "${group.title || "Untitled Group"}" permanently?\n\nThis will remove its saved name, color, and tabs from TabGroup++.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      await sendMessage({ type: "DELETE_SAVED_GROUP", payload: { groupId: group.id } });
      selectGroup(null);
      await refresh();
    } catch (e) {
      console.error("Failed to delete group:", e);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {!group.isLive ? (
        <button
          onClick={handleOpen}
          className="flex items-center gap-1.5 rounded-lg bg-tg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
          Open all
        </button>
      ) : (
        <button
          onClick={handleClose}
          title="Close the live Chrome group but keep its saved name, color, and tabs in TabGroup++"
          className="flex items-center gap-1.5 rounded-lg border border-tg-border bg-tg-card px-3 py-1.5 text-sm font-medium text-tg-text hover:bg-tg-hover transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
          Close group
        </button>
      )}
      <button
        onClick={handleDelete}
        className="p-1.5 rounded-lg text-tg-text-secondary hover:text-red-500 hover:bg-tg-hover transition-colors"
        title="Delete this saved group permanently"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  );
}
