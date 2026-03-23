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
const POLL_MAX_ATTEMPTS = 8;

let currentAnchor: Element | null = null;
let currentDoc: Document | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let debugEnabled = false;

let sessionStartMs: number | null = null;
let messagesSentCount = 0;

let myTabId: number | null = null;
let tabIdReady: Promise<number | null>;

tabIdReady = new Promise((resolve) => {
  chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
    myTabId = response?.tabId ?? null;
    resolve(myTabId);
  });
});

function sendAnalytics(eventName: string, params: Record<string, unknown>): void {
  chrome.runtime.sendMessage({ type: 'ANALYTICS_EVENT', eventName, params });
}

getStorageKey('debug').then((v) => {
  debugEnabled = v ?? false;
});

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
  if (sessionStartMs !== null) {
    sendAnalytics('pimb_session_stop', {
      duration_ms: Date.now() - sessionStartMs,
      messages_sent_count: messagesSentCount,
    });
    sessionStartMs = null;
    messagesSentCount = 0;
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
        onMessageSent: (item, mode, messageIndex) => {
          messagesSentCount++;
          sendAnalytics('pimb_message_sent', {
            message_text: item.text.slice(0, 96),
            mode,
            message_index: messageIndex,
          });
        },
        onError: (errorType) => {
          sendAnalytics('pimb_error', { error_type: errorType });
        },
      });
      sendAnalytics('pimb_session_start', {
        msgs_per_min: payload.config.msgsPerMin,
        variance_pct: payload.config.variancePct,
        mode: payload.mode,
        active_list_name: payload.activeListName ?? '',
      });
      sessionStartMs = Date.now();
      messagesSentCount = 0;
      if (myTabId) setTabStorageKey(tabStateKey(myTabId), 'running').catch(() => {});
    });
  }
  if (msg.type === 'STOP') {
    sendAnalytics('pimb_session_stop', {
      duration_ms: sessionStartMs ? Date.now() - sessionStartMs : 0,
      messages_sent_count: messagesSentCount,
    });
    sessionStartMs = null;
    messagesSentCount = 0;
    stopLoop();
    if (myTabId) setTabStorageKey(tabStateKey(myTabId), 'stopped').catch(() => {});
    broadcastStatus({ type: 'STATUS', status: 'active' });
  }
});

pollForChat();
