import { handleMessage } from "./handlers";
import { registerEventListeners } from "./event-listeners";
import { runNativeParityRepair } from "./saved-groups-service";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // keep channel open for async response
});

registerEventListeners();

runNativeParityRepair()
  .then(() => {
    console.log("TabGroup++ initial native parity complete");
  })
  .catch((e) => {
    console.error("TabGroup++ initial native parity failed:", e);
  });

chrome.runtime.onInstalled.addListener(() => {
  runNativeParityRepair()
    .then(() => {
      console.log("TabGroup++ install native parity complete");
    })
    .catch((e) => {
      console.error("TabGroup++ install native parity failed:", e);
    });
});

console.log("TabGroup++ background service worker loaded");
