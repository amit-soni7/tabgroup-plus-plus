import type { GroupColor } from "../types/models";

export const STORAGE_KEYS = {
  SAVED_GROUPS: "savedGroups",
} as const;

export const GROUP_COLORS: Record<GroupColor, { hex: string; label: string }> = {
  grey: { hex: "#5F6368", label: "Grey" },
  blue: { hex: "#1A73E8", label: "Blue" },
  red: { hex: "#D93025", label: "Red" },
  yellow: { hex: "#F9AB00", label: "Yellow" },
  green: { hex: "#188038", label: "Green" },
  pink: { hex: "#D01884", label: "Pink" },
  purple: { hex: "#A142F4", label: "Purple" },
  cyan: { hex: "#007B83", label: "Cyan" },
  orange: { hex: "#E8710A", label: "Orange" },
};

export function getDashboardUrl(): string {
  return chrome.runtime.getURL("src/dashboard/index.html");
}

export function generateId(): string {
  return crypto.randomUUID();
}
