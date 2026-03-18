import { findAnchorWithIframe } from './selector';
import { insertText, submitMessage } from './sender';
import { broadcastStatus, onContentMessage } from '../shared/messaging';
import { startLoop, stopLoop, getLoopStatus } from './loop';
import { getStorageKey, setTabStorageKey } from '../shared/storage';
import { tabStateKey, tabChatKey } from '../shared/types';

if (window.self !== window.top && !window.location.pathname.startsWith('/live_chat')) {
  throw undefined;
}

const POLL_INTERVAL_MS = 500;
const POLL_MAX_ATTEMPTS = 20;

let currentAnchor: Element | null = null;
let currentDoc: Document | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let debugEnabled = false;

let myTabId: number | null = null;
let tabIdReady: Promise<number | null>;

tabIdReady = new Promise((resolve) => {
  chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
    myTabId = response?.tabId ?? null;
    resolve(myTabId);
  });
});

getStorageKey('debug').then(v => { debugEnabled = v ?? false; });

chrome.storage.onChanged.addListener((changes) => {
  if ('debug' in changes) {
    debugEnabled = changes['debug'].newValue ?? false;
  }
});

function sendStatus(status: 'active' | 'not-found' | 'error', detail?: string) {
  broadcastStatus({ type: 'STATUS', status, detail });
  if (myTabId) setTabStorageKey(tabChatKey(myTabId), status).catch(() => {});
}

function onChatFound({ anchor, doc }: { anchor: Element; doc: Document }) {
  currentAnchor = anchor;
  currentDoc = doc;
  if (debugEnabled) console.log('[pimbalizador] chat found', anchor);
  sendStatus('active');
}

function onChatNotFound() {
  currentAnchor = null;
  currentDoc = null;
  if (debugEnabled) console.log('[pimbalizador] chat not found');
  sendStatus('not-found');
}

function cleanup() {
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  currentAnchor = null;
  currentDoc = null;
  stopLoop();
  if (myTabId) setTabStorageKey(tabStateKey(myTabId), 'stopped').catch(() => {});
}

function pollForChat(attempts = 0): void {
  const result = findAnchorWithIframe();
  if (result) {
    onChatFound(result);
    return;
  }
  if (attempts < POLL_MAX_ATTEMPTS) {
    pollTimer = setTimeout(() => pollForChat(attempts + 1), POLL_INTERVAL_MS);
  } else {
    onChatNotFound();
  }
}

document.addEventListener('yt-navigate-finish', () => {
  cleanup();
  pollForChat();
});

onContentMessage((msg) => {
  if (msg.type === 'PING') return { type: 'PONG' };
  if (msg.type === 'GET_STATUS') {
    const s = getLoopStatus();
    if (s) {
      broadcastStatus({
        type: 'STATUS',
        status: 'active',
        next_send_at: s.next_send_at ?? undefined,
        next_message: s.next_message ?? undefined,
      });
    }
    return;
  }
  if (msg.type === 'SEND_TEST') {
    if (!currentAnchor) {
      sendStatus('error', 'No anchor');
      return;
    }
    const ok = insertText(currentAnchor, msg.text, currentDoc ?? document);
    if (!ok) {
      sendStatus('error', 'Input not found');
      return;
    }
    submitMessage(currentAnchor);
  }
  if (msg.type === 'START') {
    tabIdReady.then(() => {
      const { payload } = msg;
      startLoop(payload, {
        getAnchor: () => findAnchorWithIframe(),
        send: (item, anchor, doc) => {
          const ok = insertText(anchor, item.text, doc);
          if (!ok) return false;
          submitMessage(anchor);
          if (debugEnabled) console.log('[pimbalizador] sent', item.text, 'mode', payload.mode);
          return true;
        },
        onStatus: (s) => broadcastStatus(s),
        isSlowMode: (_anchor, doc) => {
          const btn = doc.querySelector('#send-button') as HTMLButtonElement | null;
          return btn?.disabled === true;
        },
      });
      if (myTabId) setTabStorageKey(tabStateKey(myTabId), 'running').catch(() => {});
    });
  }
  if (msg.type === 'STOP') {
    stopLoop();
    if (myTabId) setTabStorageKey(tabStateKey(myTabId), 'stopped').catch(() => {});
    broadcastStatus({ type: 'STATUS', status: 'active' });
  }
});

pollForChat();
