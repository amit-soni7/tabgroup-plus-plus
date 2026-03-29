import { scheduleNativeParityReconcile } from "./saved-groups-service";

export function registerEventListeners() {
  const broadcast = () => {
    scheduleNativeParityReconcile();
    chrome.runtime.sendMessage({ type: "STATE_CHANGED" }).catch(() => {});
  };

  // Tab group events
  chrome.tabGroups.onCreated.addListener(broadcast);
  chrome.tabGroups.onUpdated.addListener(broadcast);
  chrome.tabGroups.onRemoved.addListener(broadcast);
  chrome.tabGroups.onMoved.addListener(broadcast);

  // Tab events
  chrome.tabs.onCreated.addListener(broadcast);
  chrome.tabs.onRemoved.addListener(broadcast);
  chrome.tabs.onUpdated.addListener(broadcast);
  chrome.tabs.onAttached.addListener(broadcast);
  chrome.tabs.onDetached.addListener(broadcast);

  // Window events
  chrome.windows.onCreated.addListener(broadcast);
  chrome.windows.onRemoved.addListener(broadcast);
}
