import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  calcInterval,
  selectRandom,
  selectWeighted,
  selectSequential,
  startLoop,
  stopLoop,
} from './loop';
import type { MessageItem, SendConfig } from '../shared/types';
import type { ToPopup } from '../shared/messages';

const makeMsg = (id: string, weight = 1): MessageItem => ({ id, text: `msg-${id}`, weight });

const baseConfig: SendConfig = {
  msgsPerMin: 3,
  variancePct: 30,
  mode: 'random',
  activeListIds: ['list1'],
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  stopLoop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('calcInterval', () => {
  it('returns value within ±variancePct% of base (3 msg/min, 30% variance)', () => {
    for (let i = 0; i < 100; i++) {
      const result = calcInterval(3, 30);
      expect(result).toBeGreaterThanOrEqual(14000);
      expect(result).toBeLessThanOrEqual(26000);
    }
  });

  it('returns exactly 1000ms when variancePct=0 (60 msg/min)', () => {
    for (let i = 0; i < 10; i++) {
      expect(calcInterval(60, 0)).toBe(1000);
    }
  });
});

describe('selectRandom', () => {
  it('selects each item ~33% over 10000 trials (uniform distribution)', () => {
    const msgs = [makeMsg('a'), makeMsg('b'), makeMsg('c')];
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 10000; i++) {
      counts[selectRandom(msgs).id]++;
    }
    for (const id of ['a', 'b', 'c']) {
      expect(counts[id] / 10000).toBeGreaterThan(0.28);
      expect(counts[id] / 10000).toBeLessThan(0.38);
    }
  });
});

describe('selectWeighted', () => {
  it('selects second item ~75% when weights are [1,3]', () => {
    const msgs = [makeMsg('a', 1), makeMsg('b', 3)];
    let bCount = 0;
    for (let i = 0; i < 10000; i++) {
      if (selectWeighted(msgs).id === 'b') bCount++;
    }
    expect(bCount / 10000).toBeGreaterThan(0.7);
    expect(bCount / 10000).toBeLessThan(0.8);
  });

  it('always returns the single item when list has one element', () => {
    const msgs = [makeMsg('only', 5)];
    for (let i = 0; i < 100; i++) {
      expect(selectWeighted(msgs).id).toBe('only');
    }
  });
});

describe('selectSequential', () => {
  it('returns msgs[0] and nextIndex=1 at index=0', () => {
    const msgs = [makeMsg('a'), makeMsg('b'), makeMsg('c')];
    const { item, nextIndex } = selectSequential(msgs, 0);
    expect(item.id).toBe('a');
    expect(nextIndex).toBe(1);
  });

  it('returns msgs[1] at index=1', () => {
    const msgs = [makeMsg('a'), makeMsg('b'), makeMsg('c')];
    const { item } = selectSequential(msgs, 1);
    expect(item.id).toBe('b');
  });

  it('wraps around: index=msgs.length returns msgs[0]', () => {
    const msgs = [makeMsg('a'), makeMsg('b')];
    const { item, nextIndex } = selectSequential(msgs, msgs.length);
    expect(item.id).toBe('a');
    expect(nextIndex).toBe(1);
  });
});

describe('startLoop / stopLoop — setTimeout only', () => {
  it('uses setTimeout (not setInterval) for scheduling', async () => {
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');

    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);

    startLoop(
      { config: baseConfig, messages: [makeMsg('a')], mode: 'random' },
      {
        getAnchor,
        send,
        onStatus,
        isSlowMode,
      },
    );

    expect(setTimeoutSpy).toHaveBeenCalled();
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  it('sends a message and reschedules after timer fires', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      {
        getAnchor,
        send,
        onStatus,
        isSlowMode,
      },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(send).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('stopLoop clears timer and stops scheduling', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      {
        getAnchor,
        send,
        onStatus,
        isSlowMode,
      },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(send).toHaveBeenCalledTimes(1);

    stopLoop();

    await vi.advanceTimersByTimeAsync(5000);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('anchor-gone mid-session', () => {
  it('does not call send when getAnchor returns null; resumes after anchor reappears', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi
      .fn()
      .mockReturnValueOnce(null)
      .mockReturnValueOnce(null)
      .mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      {
        getAnchor,
        send,
        onStatus,
        isSlowMode,
      },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(send).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ status: 'not-found' }));

    await vi.advanceTimersByTimeAsync(9000);
    expect(send).toHaveBeenCalled();
  });
});

describe('DOM failure retries', () => {
  it('retries up to 3 times, broadcasts retrying, then stops with error', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(false);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      {
        getAnchor,
        send,
        onStatus,
        isSlowMode,
      },
    );

    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(2000);

    const statuses = onStatus.mock.calls.map((c: [ToPopup]) => c[0].status);
    const retryingCalls = statuses.filter((s: string) => s === 'retrying');
    expect(retryingCalls.length).toBe(3);
    expect(statuses[statuses.length - 1]).toBe('error');

    const sendCountBeforeStop = send.mock.calls.length;
    await vi.advanceTimersByTimeAsync(10000);
    expect(send.mock.calls.length).toBe(sendCountBeforeStop);
  });
});

describe('analytics callbacks', () => {
  it('calls onMessageSent after successful send with message, mode, and index', async () => {
    const msgs = [makeMsg('a'), makeMsg('b')];
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);
    const onMessageSent = vi.fn();

    startLoop(
      { config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 }, messages: msgs, mode: 'random' },
      { getAnchor, send, onStatus, isSlowMode, onMessageSent },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMessageSent).toHaveBeenCalledTimes(1);
    const [calledMsg, calledMode, calledIndex] = onMessageSent.mock.calls[0];
    expect(calledMode).toBe('random');
    expect(typeof calledIndex).toBe('number');
    expect(msgs.some((m) => m.id === calledMsg.id)).toBe(true);
  });

  it('passes correct messageIndex for sequential mode (wrapping)', async () => {
    const msgs = [makeMsg('a'), makeMsg('b'), makeMsg('c')];
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);
    const onMessageSent = vi.fn();

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: msgs,
        mode: 'sequential',
      },
      { getAnchor, send, onStatus, isSlowMode, onMessageSent },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMessageSent).toHaveBeenCalledWith(msgs[0], 'sequential', 0);

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMessageSent).toHaveBeenCalledWith(msgs[1], 'sequential', 1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMessageSent).toHaveBeenCalledWith(msgs[2], 'sequential', 2);

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMessageSent).toHaveBeenCalledWith(msgs[0], 'sequential', 0);
  });

  it('passes correct messageIndex for random mode (indexOf)', async () => {
    const msgs = [makeMsg('x'), makeMsg('y')];
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);
    const onMessageSent = vi.fn();

    startLoop(
      { config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 }, messages: msgs, mode: 'random' },
      { getAnchor, send, onStatus, isSlowMode, onMessageSent },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMessageSent).toHaveBeenCalledTimes(1);
    const [sentMsg, , sentIndex] = onMessageSent.mock.calls[0];
    expect(sentIndex).toBe(msgs.indexOf(sentMsg));
  });

  it('calls onError with dom_not_found when getAnchor returns null', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValueOnce(null).mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);
    const onError = vi.fn();

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      { getAnchor, send, onStatus, isSlowMode, onError },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledWith('dom_not_found');
  });

  it('calls onError with send_failed when send returns false', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);
    const onError = vi.fn();

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      { getAnchor, send, onStatus, isSlowMode, onError },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledWith('send_failed');
  });

  it('calls onError with max_retries_exceeded after 4th failure', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(false);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);
    const onError = vi.fn();

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      { getAnchor, send, onStatus, isSlowMode, onError },
    );

    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(2000);

    expect(onError).toHaveBeenCalledWith('max_retries_exceeded');
  });

  it('calls onError with slow_mode when isSlowMode returns true', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    const onError = vi.fn();

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      { getAnchor, send, onStatus, isSlowMode, onError },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledWith('slow_mode');
  });
});

describe('loop integration', () => {
  it('enters slow mode wait then resumes when slow mode ends', async () => {
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: [makeMsg('a')],
        mode: 'random',
      },
      { getAnchor, send, onStatus, isSlowMode },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(send).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ status: 'slow-mode-wait' }));

    await vi.advanceTimersByTimeAsync(3000 + 1000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('resets seqIndex to 0 on startLoop restart', async () => {
    const msgs = [makeMsg('a'), makeMsg('b'), makeMsg('c')];
    const anchor = document.createElement('div');
    const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
    const send = vi.fn().mockReturnValue(true);
    const onStatus = vi.fn();
    const isSlowMode = vi.fn().mockReturnValue(false);

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: msgs,
        mode: 'sequential',
      },
      { getAnchor, send, onStatus, isSlowMode },
    );

    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1000);

    stopLoop();
    send.mockClear();

    startLoop(
      {
        config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 },
        messages: msgs,
        mode: 'sequential',
      },
      { getAnchor, send, onStatus, isSlowMode },
    );

    await vi.advanceTimersByTimeAsync(1000);
    expect(send.mock.calls[0][0].id).toBe('a');
  });
});
