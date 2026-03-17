import { onStatusMessage } from '../shared/messaging';
import type { MessageList, SendConfig } from '../shared/types';

onStatusMessage((msg) => {
  const text = msg.status === 'active' ? 'ON' : msg.status === 'not-found' ? '?' : '!';
  const color = msg.status === 'active' ? '#22c55e' : msg.status === 'not-found' ? '#f59e0b' : '#ef4444';
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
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
