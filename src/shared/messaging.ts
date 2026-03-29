import type {
  ExtensionMessage,
  MessageResponse,
  MessageResponseMap,
} from "../types/messages";

/**
 * Typed wrapper around chrome.runtime.sendMessage.
 * Sends a message to the background service worker and returns the typed response.
 */
export async function sendMessage<T extends ExtensionMessage["type"]>(
  message: Extract<ExtensionMessage, { type: T }>,
): Promise<MessageResponseMap[T]> {
  const response: MessageResponse<MessageResponseMap[T]> =
    await chrome.runtime.sendMessage(message);
  if (!response.ok) {
    throw new Error(response.error);
  }
  return response.data;
}
