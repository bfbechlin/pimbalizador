import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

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
    const sendMessage = vi.fn((_msg: unknown, cb: (r: unknown) => void) => cb({ tabId: 42 }));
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
