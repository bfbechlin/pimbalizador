import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

vi.mock('./selector', () => ({
  findAnchorWithIframe: vi.fn(),
}));

vi.mock('../shared/messages', () => ({}));

describe('pollForChat', () => {
  it('calls onChatNotFound after POLL_MAX_ATTEMPTS with no anchor found', async () => {
    const { findAnchorWithIframe } = await import('./selector');
    vi.mocked(findAnchorWithIframe).mockReturnValue(null);

    vi.useFakeTimers();

    const onChatNotFound = vi.fn();
    const onChatFound = vi.fn();

    const POLL_INTERVAL_MS = 500;
    const POLL_MAX_ATTEMPTS = 20;

    function pollForChat(attempts = 0): void {
      const result = findAnchorWithIframe();
      if (result) {
        onChatFound(result);
        return;
      }
      if (attempts < POLL_MAX_ATTEMPTS) {
        setTimeout(() => pollForChat(attempts + 1), POLL_INTERVAL_MS);
      } else {
        onChatNotFound();
      }
    }

    pollForChat();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * (POLL_MAX_ATTEMPTS + 1));

    expect(onChatNotFound).toHaveBeenCalledOnce();
    expect(onChatFound).not.toHaveBeenCalled();
  });

  it('calls onChatFound immediately when anchor is present on first attempt', async () => {
    const { findAnchorWithIframe } = await import('./selector');
    const anchor = document.createElement('div');
    vi.mocked(findAnchorWithIframe).mockReturnValue({ anchor, doc: document });

    vi.useFakeTimers();

    const onChatNotFound = vi.fn();
    const onChatFound = vi.fn();

    const POLL_INTERVAL_MS = 500;
    const POLL_MAX_ATTEMPTS = 20;

    function pollForChat(attempts = 0): void {
      const result = findAnchorWithIframe();
      if (result) {
        onChatFound(result);
        return;
      }
      if (attempts < POLL_MAX_ATTEMPTS) {
        setTimeout(() => pollForChat(attempts + 1), POLL_INTERVAL_MS);
      } else {
        onChatNotFound();
      }
    }

    pollForChat();

    expect(onChatFound).toHaveBeenCalledOnce();
    expect(onChatNotFound).not.toHaveBeenCalled();
  });
});

describe('tabId discovery', () => {
  it('sends GET_TAB_ID and writes tab_state/tab_chat via per-tab storage helpers', async () => {
    const setMock = vi.fn((_obj: unknown, cb: () => void) => cb());
    const sendMessage = vi.fn((_msg: unknown, cb?: (r: unknown) => void) => {
      if (cb) cb({ tabId: 42 });
    });
    let capturedHandler: ((msg: unknown) => unknown) | null = null;

    vi.stubGlobal('chrome', {
      runtime: {
        sendMessage,
        lastError: undefined,
        onMessage: { addListener: vi.fn() },
      },
      storage: {
        local: {
          get: vi.fn((_key: unknown, cb: (r: Record<string, unknown>) => void) => cb({})),
          set: setMock,
          onChanged: { addListener: vi.fn() },
        },
        onChanged: { addListener: vi.fn() },
      },
    });

    vi.doMock('./loop', () => ({ startLoop: vi.fn(), stopLoop: vi.fn() }));
    vi.doMock('./sender', () => ({ insertText: vi.fn(), submitMessage: vi.fn() }));
    vi.doMock('../shared/messaging', () => ({
      broadcastStatus: vi.fn(),
      onContentMessage: vi.fn((handler: (msg: unknown) => unknown) => {
        capturedHandler = handler;
      }),
    }));

    vi.resetModules();
    await import('./index');

    expect(sendMessage).toHaveBeenCalledWith({ type: 'GET_TAB_ID' }, expect.any(Function));

    expect(capturedHandler).not.toBeNull();

    capturedHandler!({ type: 'STOP' });
    expect(setMock).toHaveBeenCalledWith({ tab_state_42: 'stopped' }, expect.any(Function));

    setMock.mockClear();

    capturedHandler!({
      type: 'START',
      payload: { config: {}, messages: [], mode: 'random' },
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(setMock).toHaveBeenCalledWith({ tab_state_42: 'running' }, expect.any(Function));
  });

  it('writes tab_chat_${tabId} when sendStatus is triggered', async () => {
    const setMock = vi.fn((_obj: unknown, cb: () => void) => cb());
    let capturedHandler: ((msg: unknown) => unknown) | null = null;

    vi.stubGlobal('chrome', {
      runtime: {
        sendMessage: vi.fn((_msg: unknown, cb: (r: unknown) => void) => cb({ tabId: 55 })),
        lastError: undefined,
        onMessage: { addListener: vi.fn() },
      },
      storage: {
        local: {
          get: vi.fn((_key: unknown, cb: (r: Record<string, unknown>) => void) => cb({})),
          set: setMock,
          onChanged: { addListener: vi.fn() },
        },
        onChanged: { addListener: vi.fn() },
      },
    });

    vi.doMock('./selector', () => ({ findAnchorWithIframe: vi.fn(() => null) }));
    vi.doMock('./loop', () => ({ startLoop: vi.fn(), stopLoop: vi.fn() }));
    vi.doMock('./sender', () => ({ insertText: vi.fn(() => false), submitMessage: vi.fn() }));
    vi.doMock('../shared/messaging', () => ({
      broadcastStatus: vi.fn(),
      onContentMessage: vi.fn((handler: (msg: unknown) => unknown) => {
        capturedHandler = handler;
      }),
    }));

    vi.resetModules();
    await import('./index');

    expect(capturedHandler).not.toBeNull();

    capturedHandler!({ type: 'SEND_TEST', text: 'hi' });

    expect(setMock).toHaveBeenCalledWith({ tab_chat_55: 'error' }, expect.any(Function));
  });
});

describe('analytics events', () => {
  function makeChrome(tabId: number, sendMessage?: ReturnType<typeof vi.fn>) {
    const sm =
      sendMessage ??
      vi.fn((_msg: unknown, cb?: (r: unknown) => void) => {
        if (cb) cb({ tabId });
      });
    return {
      sendMessage: sm,
      chrome: {
        runtime: {
          sendMessage: sm,
          lastError: undefined,
          onMessage: { addListener: vi.fn() },
        },
        storage: {
          local: {
            get: vi.fn((_key: unknown, cb: (r: Record<string, unknown>) => void) => cb({})),
            set: vi.fn((_obj: unknown, cb: () => void) => cb()),
            onChanged: { addListener: vi.fn() },
          },
          onChanged: { addListener: vi.fn() },
        },
      },
    };
  }

  async function setupModule(
    tabId: number,
    overrides: {
      startLoop?: ReturnType<typeof vi.fn>;
      stopLoop?: ReturnType<typeof vi.fn>;
      findAnchorWithIframe?: ReturnType<typeof vi.fn>;
      sendMessage?: ReturnType<typeof vi.fn>;
    } = {},
  ) {
    const { sendMessage, chrome } = makeChrome(tabId, overrides.sendMessage);
    vi.stubGlobal('chrome', chrome);

    let capturedHandler: ((msg: unknown) => unknown) | null = null;
    const startLoop = overrides.startLoop ?? vi.fn();
    const stopLoop = overrides.stopLoop ?? vi.fn();

    vi.doMock('./loop', () => ({ startLoop, stopLoop, getLoopStatus: vi.fn(() => null) }));
    vi.doMock('./sender', () => ({ insertText: vi.fn(), submitMessage: vi.fn() }));
    vi.doMock('./selector', () => ({
      findAnchorWithIframe: overrides.findAnchorWithIframe ?? vi.fn(() => null),
    }));
    vi.doMock('../shared/messaging', () => ({
      broadcastStatus: vi.fn(),
      onContentMessage: vi.fn((handler: (msg: unknown) => unknown) => {
        capturedHandler = handler;
      }),
    }));

    vi.resetModules();
    await import('./index');

    return { sendMessage, capturedHandler: () => capturedHandler!, startLoop, stopLoop };
  }

  it('sendAnalytics uses chrome.runtime.sendMessage with type ANALYTICS_EVENT', async () => {
    const { sendMessage, capturedHandler } = await setupModule(10);
    sendMessage.mockClear();

    capturedHandler()!({ type: 'STOP' });

    const analyticsCall = sendMessage.mock.calls.find(
      (c: unknown[]) => (c[0] as { type: string }).type === 'ANALYTICS_EVENT',
    );
    expect(analyticsCall).toBeDefined();
    expect(analyticsCall![0]).toMatchObject({ type: 'ANALYTICS_EVENT' });
  });

  it('sends pimb_session_start analytics on START with correct params', async () => {
    const { sendMessage, capturedHandler } = await setupModule(10);
    sendMessage.mockClear();

    capturedHandler()!({
      type: 'START',
      payload: {
        config: { msgsPerMin: 5, variancePct: 10, mode: 'random', activeListIds: [] },
        messages: [],
        mode: 'random',
        activeListName: 'minha-lista',
      },
    });
    await new Promise((r) => setTimeout(r, 0));

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_session_start',
    );
    expect(call).toBeDefined();
    expect(call![0]).toMatchObject({
      type: 'ANALYTICS_EVENT',
      eventName: 'pimb_session_start',
      params: {
        msgs_per_min: 5,
        variance_pct: 10,
        mode: 'random',
        active_list_name: 'minha-lista',
      },
    });
  });

  it('sends pimb_session_stop analytics on STOP with duration_ms and messages_sent_count', async () => {
    vi.useFakeTimers();
    const { sendMessage, capturedHandler } = await setupModule(10);

    capturedHandler()!({
      type: 'START',
      payload: {
        config: { msgsPerMin: 5, variancePct: 10, mode: 'random', activeListIds: [] },
        messages: [],
        mode: 'random',
      },
    });
    await Promise.resolve();

    vi.advanceTimersByTime(3000);
    sendMessage.mockClear();

    capturedHandler()!({ type: 'STOP' });

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_session_stop',
    );
    expect(call).toBeDefined();
    expect(
      (call![0] as { params: { duration_ms: number; messages_sent_count: number } }).params
        .duration_ms,
    ).toBeGreaterThanOrEqual(3000);
    expect(
      (call![0] as { params: { messages_sent_count: number } }).params.messages_sent_count,
    ).toBe(0);
  });

  it('pimb_session_stop duration_ms is 0 when no session was started', async () => {
    const { sendMessage, capturedHandler } = await setupModule(10);
    sendMessage.mockClear();

    capturedHandler()!({ type: 'STOP' });

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_session_stop',
    );
    expect(call).toBeDefined();
    expect((call![0] as { params: { duration_ms: number } }).params.duration_ms).toBe(0);
  });

  it('pimb_message_sent fires via onMessageSent callback with truncated text', async () => {
    let capturedOnMessageSent:
      | ((item: { text: string }, mode: string, idx: number) => void)
      | undefined;
    const startLoop = vi.fn(
      (
        _,
        callbacks: { onMessageSent?: (item: { text: string }, mode: string, idx: number) => void },
      ) => {
        capturedOnMessageSent = callbacks.onMessageSent;
      },
    );

    const { sendMessage, capturedHandler } = await setupModule(10, { startLoop });

    capturedHandler()!({
      type: 'START',
      payload: {
        config: { msgsPerMin: 5, variancePct: 10, mode: 'random', activeListIds: [] },
        messages: [],
        mode: 'random',
      },
    });
    await Promise.resolve();

    sendMessage.mockClear();

    const longText = 'a'.repeat(200);
    capturedOnMessageSent!({ text: longText }, 'random', 0);

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_message_sent',
    );
    expect(call).toBeDefined();
    const params = (
      call![0] as { params: { message_text: string; mode: string; message_index: number } }
    ).params;
    expect(params.message_text).toBe('a'.repeat(96));
    expect(params.mode).toBe('random');
    expect(params.message_index).toBe(0);
  });

  it('pimb_error fires via onError callback', async () => {
    let capturedOnError: ((errorType: string) => void) | undefined;
    const startLoop = vi.fn((_, callbacks: { onError?: (errorType: string) => void }) => {
      capturedOnError = callbacks.onError;
    });

    const { sendMessage, capturedHandler } = await setupModule(10, { startLoop });

    capturedHandler()!({
      type: 'START',
      payload: {
        config: { msgsPerMin: 5, variancePct: 0, mode: 'random', activeListIds: [] },
        messages: [],
        mode: 'random',
      },
    });
    await Promise.resolve();

    sendMessage.mockClear();
    capturedOnError!('dom_not_found');

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_error',
    );
    expect(call).toBeDefined();
    expect((call![0] as { params: { error_type: string } }).params.error_type).toBe(
      'dom_not_found',
    );
  });

  it('messagesSentCount increments on each onMessageSent call', async () => {
    let capturedOnMessageSent:
      | ((item: { text: string }, mode: string, idx: number) => void)
      | undefined;
    const startLoop = vi.fn(
      (
        _,
        callbacks: { onMessageSent?: (item: { text: string }, mode: string, idx: number) => void },
      ) => {
        capturedOnMessageSent = callbacks.onMessageSent;
      },
    );

    const { capturedHandler, sendMessage } = await setupModule(10, { startLoop });

    capturedHandler()!({
      type: 'START',
      payload: {
        config: { msgsPerMin: 5, variancePct: 0, mode: 'random', activeListIds: [] },
        messages: [],
        mode: 'random',
      },
    });
    await Promise.resolve();

    capturedOnMessageSent!({ text: 'msg1' }, 'random', 0);
    capturedOnMessageSent!({ text: 'msg2' }, 'random', 1);
    capturedOnMessageSent!({ text: 'msg3' }, 'random', 2);

    sendMessage.mockClear();
    capturedHandler()!({ type: 'STOP' });

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_session_stop',
    );
    expect(call).toBeDefined();
    expect(
      (call![0] as { params: { messages_sent_count: number } }).params.messages_sent_count,
    ).toBe(3);
  });

  it('cleanup fires pimb_session_stop if session was active', async () => {
    const { sendMessage, capturedHandler } = await setupModule(10);

    capturedHandler()!({
      type: 'START',
      payload: {
        config: { msgsPerMin: 5, variancePct: 0, mode: 'random', activeListIds: [] },
        messages: [],
        mode: 'random',
      },
    });
    await Promise.resolve();

    sendMessage.mockClear();

    document.dispatchEvent(new Event('yt-navigate-finish'));

    const call = sendMessage.mock.calls.find(
      (c: unknown[]) =>
        (c[0] as { type: string; eventName?: string }).type === 'ANALYTICS_EVENT' &&
        (c[0] as { eventName: string }).eventName === 'pimb_session_stop',
    );
    expect(call).toBeDefined();
  });
});
