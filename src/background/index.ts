import type { MessageList, SendConfig } from '../shared/types';

const tabStatus = new Map<number, string>();
let isRunning = false;

function applyIcon(tabId: number, status: string): void {
  const path = isRunning
    ? 'icons/icon-base-red.png'
    : status === 'active'
      ? 'icons/icon-base-green.png'
      : 'icons/icon-base-yellow.png';
  chrome.action.setIcon({ tabId, path: { 48: path } }).catch(() => {});
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type !== 'STATUS') return;
  const tabId = sender.tab?.id;
  if (!tabId) return;
  tabStatus.set(tabId, msg.status);
  const text = msg.status === 'active' ? 'ON' : msg.status === 'not-found' ? '?' : '!';
  const color = msg.status === 'active' ? '#22c55e' : msg.status === 'not-found' ? '#f59e0b' : '#ef4444';
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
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
