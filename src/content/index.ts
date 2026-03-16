import { findAnchorWithIframe } from './selector';
import { insertText, submitMessage } from './sender';
import { broadcastStatus, onContentMessage } from '../shared/messaging';

if (window.self !== window.top && !window.location.pathname.startsWith('/live_chat')) {
  throw undefined;
}

const POLL_INTERVAL_MS = 500;
const POLL_MAX_ATTEMPTS = 20;

let currentAnchor: Element | null = null;
let currentDoc: Document | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;

function sendStatus(status: 'active' | 'not-found' | 'error', detail?: string) {
  broadcastStatus({ type: 'STATUS', status, detail });
}

function onChatFound({ anchor, doc }: { anchor: Element; doc: Document }) {
  currentAnchor = anchor;
  currentDoc = doc;
  if (__DEBUG__) console.log('[pimbalizador] chat found', anchor);
  sendStatus('active');
}

function onChatNotFound() {
  currentAnchor = null;
  currentDoc = null;
  if (__DEBUG__) console.log('[pimbalizador] chat not found');
  sendStatus('not-found');
}

function cleanup() {
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  currentAnchor = null;
  currentDoc = null;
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
});

pollForChat();
