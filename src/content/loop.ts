import type { MessageItem, SendConfig } from '../shared/types';
import type { ToPopup } from '../shared/messages';

export interface LoopCallbacks {
  getAnchor: () => { anchor: Element; doc: Document } | null;
  send: (msg: MessageItem, anchor: Element, doc: Document) => boolean;
  onStatus: (s: ToPopup) => void;
  isSlowMode: (anchor: Element, doc: Document) => boolean;
  onMessageSent?: (msg: MessageItem, mode: SendConfig['mode'], messageIndex: number) => void;
  onError?: (
    errorType: 'dom_not_found' | 'send_failed' | 'slow_mode' | 'max_retries_exceeded',
  ) => void;
}

interface LoopState {
  config: SendConfig;
  messages: MessageItem[];
  mode: SendConfig['mode'];
  timer: ReturnType<typeof setTimeout> | null;
  retryCount: number;
  seqIndex: number;
  active: boolean;
  callbacks: LoopCallbacks;
  pendingMsg: MessageItem | null;
  nextSendAt: number | null;
}

const RETRY_INTERVAL_MS = 2000;
const POLL_RECONNECT_MS = 3000;
const POLL_SLOW_MODE_MS = 3000;

let state: LoopState | null = null;

export function calcInterval(msgsPerMin: number, variancePct: number): number {
  const base = (60 / msgsPerMin) * 1000;
  const variance = variancePct / 100;
  const factor = 1 + (Math.random() * 2 - 1) * variance;
  return Math.round(base * factor);
}

export function selectRandom(msgs: MessageItem[]): MessageItem {
  return msgs[Math.floor(Math.random() * msgs.length)];
}

export function selectWeighted(msgs: MessageItem[]): MessageItem {
  const total = msgs.reduce((sum, m) => sum + m.weight, 0);
  let r = Math.random() * total;
  for (const m of msgs) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return msgs[msgs.length - 1];
}

export function selectSequential(
  msgs: MessageItem[],
  index: number,
): { item: MessageItem; nextIndex: number } {
  const i = index % msgs.length;
  return { item: msgs[i], nextIndex: (i + 1) % msgs.length };
}

function selectMessage(s: LoopState): MessageItem {
  if (s.mode === 'weighted') return selectWeighted(s.messages);
  if (s.mode === 'sequential') {
    const { item, nextIndex } = selectSequential(s.messages, s.seqIndex);
    s.seqIndex = nextIndex;
    return item;
  }
  return selectRandom(s.messages);
}

function scheduleNextSend(s: LoopState): void {
  if (!s.active) return;
  const delay = calcInterval(s.config.msgsPerMin, s.config.variancePct);
  s.pendingMsg = selectMessage(s);
  s.nextSendAt = Date.now() + delay;
  s.callbacks.onStatus({
    type: 'STATUS',
    status: 'active',
    next_send_at: s.nextSendAt,
    next_message: s.pendingMsg.text,
  });
  s.timer = setTimeout(() => runSendCycle(s), delay);
}

function pollForChatReconnect(s: LoopState): void {
  if (!s.active) return;
  s.timer = setTimeout(() => {
    if (!s.active) return;
    const result = s.callbacks.getAnchor();
    if (result) {
      s.retryCount = 0;
      scheduleNextSend(s);
    } else {
      pollForChatReconnect(s);
    }
  }, POLL_RECONNECT_MS);
}

function pollForSlowModeEnd(s: LoopState, anchor: Element, doc: Document): void {
  if (!s.active) return;
  s.timer = setTimeout(() => {
    if (!s.active) return;
    if (!s.callbacks.isSlowMode(anchor, doc)) {
      scheduleNextSend(s);
    } else {
      pollForSlowModeEnd(s, anchor, doc);
    }
  }, POLL_SLOW_MODE_MS);
}

function scheduleRetry(s: LoopState): void {
  if (!s.active) return;
  s.timer = setTimeout(() => runSendCycle(s), RETRY_INTERVAL_MS);
}

function runSendCycle(s: LoopState): void {
  if (!s.active) return;

  const result = s.callbacks.getAnchor();
  if (!result) {
    s.callbacks.onStatus({ type: 'STATUS', status: 'not-found' });
    s.callbacks.onError?.('dom_not_found');
    pollForChatReconnect(s);
    return;
  }

  const { anchor, doc } = result;

  if (s.callbacks.isSlowMode(anchor, doc)) {
    s.callbacks.onStatus({ type: 'STATUS', status: 'slow-mode-wait' });
    s.callbacks.onError?.('slow_mode');
    pollForSlowModeEnd(s, anchor, doc);
    return;
  }

  const msg = s.pendingMsg ?? selectMessage(s);
  s.pendingMsg = null;
  const ok = s.callbacks.send(msg, anchor, doc);

  if (!ok) {
    s.retryCount++;
    if (s.retryCount <= 3) {
      s.callbacks.onStatus({ type: 'STATUS', status: 'retrying' });
      s.callbacks.onError?.('send_failed');
      scheduleRetry(s);
    } else {
      s.callbacks.onError?.('max_retries_exceeded');
      stopLoop();
      s.callbacks.onStatus({ type: 'STATUS', status: 'error' });
    }
    return;
  }

  s.retryCount = 0;
  const msgIndex =
    s.mode === 'sequential'
      ? (s.seqIndex - 1 + s.messages.length) % s.messages.length
      : s.messages.indexOf(msg);
  s.callbacks.onMessageSent?.(msg, s.mode, msgIndex);
  scheduleNextSend(s);
}

export function startLoop(
  payload: { config: SendConfig; messages: MessageItem[]; mode: SendConfig['mode'] },
  callbacks: LoopCallbacks,
): void {
  if (state?.timer !== null && state?.timer !== undefined) {
    clearTimeout(state.timer);
  }

  state = {
    config: payload.config,
    messages: payload.messages,
    mode: payload.mode,
    timer: null,
    retryCount: 0,
    seqIndex: 0,
    active: true,
    pendingMsg: null,
    nextSendAt: null,
    callbacks,
  };

  scheduleNextSend(state);
}

export function getLoopStatus(): {
  next_send_at: number | null;
  next_message: string | null;
} | null {
  if (!state?.active) return null;
  return { next_send_at: state.nextSendAt, next_message: state.pendingMsg?.text ?? null };
}

export function stopLoop(): void {
  if (state) {
    if (state.timer !== null) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    state.active = false;
  }
}
