import { useState } from "react";
import { useTabGroupContext, CURRENT_SESSION_ID } from "../context/TabGroupContext";
import { sendMessage } from "../../shared/messaging";
import type { GroupColor } from "../../types/models";
import ColorPicker from "./ColorPicker";

export default function SidebarHeader() {
  const { state, refresh } = useTabGroupContext();
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveColor, setSaveColor] = useState<GroupColor>("blue");
  const [saving, setSaving] = useState(false);

  const isCurrentSessionSelected = state.selectedGroupId === CURRENT_SESSION_ID;

  const handleSave = async () => {
    if (isCurrentSessionSelected) {
      setShowSaveDialog(true);
      setSaveName("");
      setSaveColor("blue");
      return;
    }

    try {
      await sendMessage({ type: "SAVE_UNGROUPED_TABS" });
      await refresh();
    } catch (e) {
      console.error("Failed to save tabs:", e);
    }
  };

  const handleSaveConfirm = async () => {
    if (!saveName.trim()) return;
    setSaving(true);
    try {
      await sendMessage({
        type: "SAVE_UNGROUPED_TABS_WITH_OPTIONS",
        payload: { title: saveName.trim(), color: saveColor },
      });
      setShowSaveDialog(false);
      await refresh();
    } catch (e) {
      console.error("Failed to save tabs:", e);
    } finally {
      setSaving(false);
    }
  };

  const handleOneTab = async () => {
    const confirmed = confirm(
      "This will:\n" +
      "1. Save & close all tab groups\n" +
      "2. Group remaining ungrouped tabs\n" +
      "3. Close everything except your active tab\n\n" +
      "The dashboard will stay open. Continue?"
    );
    if (!confirmed) return;

    try {
      await sendMessage({ type: "ONE_TAB" });
      await refresh();
    } catch (e) {
      console.error("Failed to run One Tab:", e);
    }
  };

  return (
    <div className="p-4 border-b border-tg-border">
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-lg font-semibold text-tg-text">TabGroup++</h1>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 rounded-lg bg-tg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
          </svg>
          Save
        </button>
        <button
          onClick={handleOneTab}
          className="flex items-center gap-1.5 rounded-lg border border-tg-border bg-tg-card px-3 py-1.5 text-sm font-medium text-tg-text hover:bg-tg-hover transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          One Tab
        </button>
      </div>

      {showSaveDialog && (
        <div className="mt-3 p-3 rounded-xl border border-tg-border bg-tg-toolbar">
          <label className="block text-xs font-medium text-tg-text-secondary mb-1">
            Group Name
          </label>
          <input
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSaveConfirm();
              if (e.key === "Escape") setShowSaveDialog(false);
            }}
            autoFocus
            placeholder="Enter group name..."
            className="w-full rounded-lg border border-tg-border bg-tg-frame px-3 py-2 text-sm text-tg-text outline-none focus:border-tg-accent transition-colors"
          />
          <label className="block text-xs font-medium text-tg-text-secondary mt-3 mb-1">
            Color
          </label>
          <ColorPicker currentColor={saveColor} onChange={setSaveColor} />
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleSaveConfirm}
              disabled={!saveName.trim() || saving}
              className="flex-1 rounded-lg bg-tg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Group"}
            </button>
            <button
              onClick={() => setShowSaveDialog(false)}
              className="rounded-lg border border-tg-border px-3 py-1.5 text-sm font-medium text-tg-text hover:bg-tg-hover transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
