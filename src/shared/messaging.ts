import type { ToContent, ToPopup } from './messages';

export async function sendToContent(msg: ToContent): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
}

export function broadcastStatus(msg: ToPopup): void {
  chrome.runtime.sendMessage(msg).catch(() => {});
}

export function onContentMessage(handler: (msg: ToContent) => ToPopup | void): void {
  chrome.runtime.onMessage.addListener(handler);
}

type StatusMsg = Extract<ToPopup, { type: 'STATUS' }>;

export function onStatusMessage(handler: (msg: StatusMsg) => void): void {
  chrome.runtime.onMessage.addListener((msg: ToPopup) => {
    if (msg.type === 'STATUS') handler(msg as StatusMsg);
  });
}
