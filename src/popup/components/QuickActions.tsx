import { sendMessage } from "../../shared/messaging";

export default function QuickActions() {
  const openDashboard = async () => {
    const dashboardUrl = chrome.runtime.getURL("src/dashboard/index.html");
    // Reuse existing dashboard tab if already open
    const tabs = await chrome.tabs.query({ url: dashboardUrl });
    if (tabs.length > 0 && tabs[0].id) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      await chrome.windows.update(tabs[0].windowId, { focused: true });
    } else {
      await chrome.tabs.create({ url: dashboardUrl, pinned: true });
    }
    window.close();
  };

  const handleSave = async () => {
    try {
      await sendMessage({ type: "SAVE_UNGROUPED_TABS" });
      window.close();
    } catch (e) {
      console.error("Failed to save tabs:", e);
    }
  };

  const handleGroupHighlighted = async () => {
    try {
      await sendMessage({ type: "CREATE_GROUP_FROM_HIGHLIGHTED" });
      window.close();
    } catch (e) {
      console.error("Failed to group highlighted tabs:", e);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={openDashboard}
        className="w-full rounded-lg bg-tg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
      >
        Open Dashboard
      </button>
      <button
        onClick={handleSave}
        className="w-full rounded-lg border border-tg-border bg-tg-card px-4 py-2 text-sm font-medium text-tg-text hover:bg-tg-hover transition-colors"
      >
        Save Current Tabs
      </button>
      <button
        onClick={handleGroupHighlighted}
        className="w-full rounded-lg border border-tg-border bg-tg-card px-4 py-2 text-sm font-medium text-tg-text hover:bg-tg-hover transition-colors"
      >
        Group Highlighted Tabs
      </button>
    </div>
  );
}
