import type { MessageList, SendConfig } from '../shared/types';

const tabStatus = new Map<number, string>();
let isRunning = false;
const iconCache = new Map<string, ImageData>();

async function loadIcon(name: string): Promise<ImageData> {
  if (iconCache.has(name)) return iconCache.get(name)!;
  const url = chrome.runtime.getURL(`icons/${name}.ico`);
  const blob = await fetch(url).then((r) => r.blob());
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  const data = canvas.getContext('2d')!.getImageData(0, 0, bitmap.width, bitmap.height);
  iconCache.set(name, data);
  return data;
}

async function applyIcon(tabId: number, status: string): Promise<void> {
  const name = isRunning ? 'red' : status === 'active' ? 'green' : 'yellow';
  const imageData = await loadIcon(name);
  chrome.action.setIcon({ tabId, imageData: { '48': imageData } }).catch(console.error);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type !== 'STATUS') return;
  const tabId = sender.tab?.id;
  if (!tabId) return;
  tabStatus.set(tabId, msg.status);
  applyIcon(tabId, msg.status);
});

chrome.storage.onChanged.addListener((changes) => {
  if (!changes.runState) return;
  isRunning = changes.runState.newValue === 'running';
  for (const [tabId, status] of tabStatus) {
    applyIcon(tabId, status);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => tabStatus.delete(tabId));
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') tabStatus.delete(tabId);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-sending') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  const tabId = tab.id;

  const result = await chrome.storage.local.get(['runState', 'config', 'lists']);
  const runState = result.runState as 'running' | 'stopped' | undefined;

  if (runState === 'running') {
    chrome.tabs.sendMessage(tabId, { type: 'STOP' }).catch(() => {});
  } else {
    const config = result.config as SendConfig | undefined;
    const lists = result.lists as MessageList[] | undefined;
    if (!config || !lists) return;
    const activeList = lists.find((l) => l.id === config.activeListIds[0]);
    if (!activeList) return;
    chrome.tabs
      .sendMessage(tabId, {
        type: 'START',
        payload: { config, messages: activeList.messages, mode: config.mode },
      })
      .catch(() => {});
  }
});
