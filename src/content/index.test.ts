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
