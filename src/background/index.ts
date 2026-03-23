import type { MessageList, SendConfig } from '../shared/types';
import { tabStateKey, tabConfigKey, tabChatKey, tabSessionKey } from '../shared/types';
import {
  getTabStorageKey,
  setTabStorageKey,
  removeTabStorageKeys,
  getStorageKey,
} from '../shared/storage';
import { sendEvent } from '../shared/analytics';
import { GA_CONFIG } from '../shared/ga-config';

const tabStatus = new Map<number, string>();
let baseBitmapCache: ImageBitmap | null = null;
let lastActiveTabId: number | null = null;

async function initClientId(): Promise<void> {
  const existing = await getTabStorageKey<string>('ga_client_id');
  if (existing) return;
  await setTabStorageKey('ga_client_id', crypto.randomUUID());
}

async function ensureSessionId(tabId: number): Promise<number> {
  const key = tabSessionKey(tabId);
  const existing = await getTabStorageKey<number>(key);
  if (existing) return existing;
  const id = Date.now();
  await setTabStorageKey(key, id);
  return id;
}

chrome.runtime.onInstalled.addListener(() => {
  initClientId();
});
chrome.runtime.onStartup.addListener(() => {
  initClientId();
});

chrome.tabs.onActivated.addListener((info) => {
  lastActiveTabId = info.tabId;
  chrome.tabs
    .get(info.tabId)
    .then(async (tab) => {
      if (tab.url?.includes('youtube.com')) {
        const status = tabStatus.get(info.tabId) ?? 'unknown';
        const rs = await getTabStorageKey<string>(tabStateKey(info.tabId));
        applyIcon(info.tabId, getDotColor(status, rs === 'running'));
      } else {
        applyIcon(info.tabId, null);
      }
    })
    .catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId) => {
  if (lastActiveTabId === tabId) lastActiveTabId = null;
});

async function renderIconWithBadge(
  baseUrl: string,
  dotColor: string | null,
  size: number,
): Promise<ImageData> {
  if (!baseBitmapCache) {
    const blob = await fetch(baseUrl).then((r) => r.blob());
    baseBitmapCache = await createImageBitmap(blob);
  }
  const bitmap = await createImageBitmap(baseBitmapCache, {
    resizeWidth: size,
    resizeHeight: size,
  });
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, size, size);

  if (dotColor !== null) {
    const radius = Math.max(4, Math.floor(size * 0.22));
    const x = size - radius - 1;
    const y = size - radius - 1;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = Math.max(1, Math.floor(size * 0.05));
    ctx.stroke();
  }

  return ctx.getImageData(0, 0, size, size);
}

async function applyIcon(tabId: number, dotColor: string | null): Promise<void> {
  const baseUrl = chrome.runtime.getURL('icons/icon128.png');
  const [img16, img48] = await Promise.all([
    renderIconWithBadge(baseUrl, dotColor, 16),
    renderIconWithBadge(baseUrl, dotColor, 48),
  ]);
  chrome.action.setIcon({ tabId, imageData: { '16': img16, '48': img48 } }).catch(console.error);
}

function getDotColor(status: string, running: boolean): string | null {
  if (running) return '#5cbcae';
  if (status === 'active') return '#9ca3af';
  if (status === 'not-found' || status === 'error') return '#ef4444';
  return null;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_TAB_ID') {
    sendResponse({ tabId: sender.tab?.id });
    return true;
  }
  if (msg.type === 'ANALYTICS_EVENT') {
    const tabId = sender.tab?.id;
    if (!tabId) return;
    Promise.all([
      getTabStorageKey<string>('ga_client_id'),
      ensureSessionId(tabId),
      getStorageKey('debug'),
    ]).then(([clientId, sessionId, debug]) => {
      if (!clientId) return;
      sendEvent(
        { ...GA_CONFIG, debug: debug ?? false },
        clientId,
        sessionId,
        msg.eventName,
        msg.params,
      );
    });
    return;
  }
  if (msg.type !== 'STATUS') return;
  const tabId = sender.tab?.id;
  if (!tabId) return;
  tabStatus.set(tabId, msg.status);
  getTabStorageKey<string>(tabStateKey(tabId)).then((rs) => {
    const dotColor = getDotColor(msg.status, rs === 'running');
    applyIcon(tabId, dotColor);
  });
});

chrome.storage.onChanged.addListener((changes) => {
  for (const key of Object.keys(changes)) {
    const match = key.match(/^tab_state_(\d+)$/);
    if (match) {
      const tabId = Number(match[1]);
      const running = changes[key].newValue === 'running';
      const status = tabStatus.get(tabId) ?? 'unknown';
      const dotColor = getDotColor(status, running);
      applyIcon(tabId, dotColor);
    }
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabStatus.delete(tabId);
  Promise.all([
    getTabStorageKey<string>(tabStateKey(tabId)),
    getTabStorageKey<string>('ga_client_id'),
    getTabStorageKey<number>(tabSessionKey(tabId)),
  ])
    .then(([runState, clientId, sessionId]) => {
      if (runState === 'running' && clientId && sessionId) {
        getStorageKey('debug').then((debug) => {
          sendEvent(
            { ...GA_CONFIG, debug: debug ?? false },
            clientId,
            sessionId,
            'pimb_session_stop',
            { duration_ms: 0, messages_sent_count: 0 },
          );
        });
      }
    })
    .finally(() => {
      removeTabStorageKeys([
        tabStateKey(tabId),
        tabConfigKey(tabId),
        tabChatKey(tabId),
        tabSessionKey(tabId),
      ]);
    });
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') {
    tabStatus.delete(tabId);
    applyIcon(tabId, null).catch(() => {});
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-sending') return;
  let tabId = lastActiveTabId;
  if (!tabId) {
    const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
    const focused = windows.find((w) => w.focused) ?? windows[0];
    if (!focused?.id) return;
    const [tab] = await chrome.tabs.query({ active: true, windowId: focused.id });
    tabId = tab?.id ?? null;
  }
  if (!tabId) return;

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
    chrome.tabs
      .sendMessage(tabId, {
        type: 'START',
        payload: {
          config: tabConfig,
          messages: activeList.messages,
          mode: tabConfig.mode,
          activeListName: activeList.name,
        },
      })
      .catch(() => {});
  }
});
