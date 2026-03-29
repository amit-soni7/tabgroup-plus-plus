/**
 * Reads Chrome's active theme and applies colors as CSS custom properties.
 * Falls back to prefers-color-scheme defaults defined in globals.css.
 */

type ThemeColor = [number, number, number]; // RGB tuple from chrome.theme

function rgbStr(color: ThemeColor | undefined): string | null {
  if (!color) return null;
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function rgbStrAlpha(
  color: ThemeColor | undefined,
  alpha: number,
): string | null {
  if (!color) return null;
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function setVar(name: string, value: string | null) {
  if (value) {
    document.documentElement.style.setProperty(name, value);
  }
}

export async function applyThemeColors(): Promise<void> {
  try {
    const theme = await chrome.theme.getCurrent();
    const colors = theme.colors as Record<string, ThemeColor> | undefined;
    if (!colors) return; // no custom theme, CSS defaults apply

    setVar("--tg-frame", rgbStr(colors.frame));
    setVar("--tg-frame-secondary", rgbStr(colors.frame_inactive ?? colors.frame));
    setVar("--tg-toolbar", rgbStr(colors.toolbar));
    setVar("--tg-accent", rgbStr(colors.button_background ?? colors.frame));
    setVar("--tg-text", rgbStr(colors.toolbar_text ?? colors.tab_text));
    setVar("--tg-text-secondary", rgbStr(colors.tab_background_text));
    setVar("--tg-border", rgbStrAlpha(colors.toolbar_text, 0.15));
    setVar("--tg-hover", rgbStrAlpha(colors.toolbar_text, 0.06));
    setVar("--tg-card", rgbStr(colors.toolbar));
    setVar(
      "--tg-card-selected",
      rgbStrAlpha(colors.button_background ?? colors.frame, 0.12),
    );
  } catch {
    // chrome.theme may not be available (e.g., in tests). CSS defaults apply.
  }
}

export function listenForThemeChanges(): void {
  try {
    chrome.theme.onUpdated.addListener(() => {
      applyThemeColors();
    });
  } catch {
    // Ignore if theme API unavailable
  }
}
