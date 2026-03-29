import type { TabInfo } from "../types/models";

/**
 * Generate a short group name from tab titles using Chrome's built-in AI.
 * Falls back to a date-based name if the AI API is unavailable.
 */
export async function generateGroupName(tabs: TabInfo[]): Promise<string> {
  try {
    // Chrome's built-in Prompt API (available in Chrome 127+)
    const ai = (globalThis as any).ai ?? (globalThis as any).chrome?.aiOriginTrial;
    if (!ai?.languageModel) {
      return fallbackName();
    }

    const capabilities = await ai.languageModel.capabilities();
    if (capabilities.available === "no") {
      return fallbackName();
    }

    const session = await ai.languageModel.create();
    const titles = tabs.map((t) => t.title).slice(0, 10).join(", ");
    const result: string = await session.prompt(
      `Given these browser tab titles, suggest a short 2-4 word group name that describes the common topic. Only output the group name, nothing else.\n\nTabs: ${titles}`,
    );
    session.destroy();

    const name = result.trim();
    return name.length > 0 && name.length <= 50 ? name : fallbackName();
  } catch {
    return fallbackName();
  }
}

function fallbackName(): string {
  const now = new Date();
  return `Group ${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}
