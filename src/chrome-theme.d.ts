declare namespace chrome.theme {
  interface ThemeInfo {
    colors?: Record<string, [number, number, number]>;
    properties?: Record<string, string>;
    images?: Record<string, string>;
  }

  function getCurrent(): Promise<ThemeInfo>;

  const onUpdated: chrome.events.Event<(updateInfo: {
    theme: ThemeInfo;
  }) => void>;
}
