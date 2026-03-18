import type { MessageList, SendConfig } from '../shared/types';
import { tabStateKey, tabConfigKey, tabChatKey } from '../shared/types';
import { getTabStorageKey, removeTabStorageKeys } from '../shared/storage';

const tabStatus = new Map<number, string>();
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

async function applyIcon(tabId: number, status: string, running: boolean): Promise<void> {
  const name = running ? 'red' : status === 'active' ? 'green' : 'yellow';
  const imageData = await loadIcon(name);
  chrome.action.setIcon({ tabId, imageData: { '48': imageData } }).catch(console.error);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_TAB_ID') {
    sendResponse({ tabId: sender.tab?.id });
    return true;
  }
  if (msg.type !== 'STATUS') return;
  const tabId = sender.tab?.id;
  if (!tabId) return;
  tabStatus.set(tabId, msg.status);
  getTabStorageKey<string>(tabStateKey(tabId)).then((rs) => {
    applyIcon(tabId, msg.status, rs === 'running');
  });
});

chrome.storage.onChanged.addListener((changes) => {
  for (const key of Object.keys(changes)) {
    const match = key.match(/^tab_state_(\d+)$/);
    if (match) {
      const tabId = Number(match[1]);
      const running = changes[key].newValue === 'running';
      const status = tabStatus.get(tabId) ?? 'unknown';
      applyIcon(tabId, status, running);
    }
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStatus.delete(tabId);
  removeTabStorageKeys([
    tabStateKey(tabId),
    tabConfigKey(tabId),
    tabChatKey(tabId),
  ]);
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') tabStatus.delete(tabId);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-sending') return;
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  const focusedWindow = windows.find((w) => w.focused) ?? windows[0];
  if (!focusedWindow?.id) return;
  const [tab] = await chrome.tabs.query({ active: true, windowId: focusedWindow.id });
  if (!tab?.id) return;
  const tabId = tab.id;

  const stateKey = tabStateKey(tabId);
  const configKey = tabConfigKey(tabId);
  const result = await chrome.storage.local.get([stateKey, configKey, 'lists']);
  const currentRunState = result[stateKey] as 'running' | 'stopped' | undefined;

  if (currentRunState === 'running') {
    chrome.tabs.sendMessage(tabId, { type: 'STOP' }).catch(() => {});
  } else {
    const tabConfig = result[configKey] as SendConfig | undefined;
    const allLists = result.lists as MessageList[] | undefined;
    if (!tabConfig || !allLists) return;
    const activeList = allLists.find((l) => l.id === tabConfig.activeListIds[0]);
    if (!activeList) return;
    chrome.tabs.sendMessage(tabId, {
      type: 'START',
      payload: { config: tabConfig, messages: activeList.messages, mode: tabConfig.mode },
    }).catch(() => {});
  }
});
