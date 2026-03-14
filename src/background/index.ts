import type { ToPopup } from '../shared/messages';

chrome.runtime.onMessage.addListener((msg: ToPopup) => {
  if (msg.type === 'STATUS') {
    const text = msg.status === 'active' ? 'ON' : msg.status === 'not-found' ? '?' : '!';
    const color = msg.status === 'active' ? '#22c55e' : msg.status === 'not-found' ? '#f59e0b' : '#ef4444';
    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color });
  }
});
