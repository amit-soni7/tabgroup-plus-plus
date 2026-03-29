import type { SavedGroup } from "../types/models";
import { STORAGE_KEYS } from "./constants";

export async function getSavedGroups(): Promise<SavedGroup[]> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.SAVED_GROUPS);
  return (result[STORAGE_KEYS.SAVED_GROUPS] as SavedGroup[] | undefined) ?? [];
}

export async function setSavedGroups(groups: SavedGroup[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.SAVED_GROUPS]: groups });
}
