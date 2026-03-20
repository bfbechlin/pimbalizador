import { describe, it, expect, vi, beforeEach } from 'vitest';

class MockOffscreenCanvas {
  getContext() {
    return {
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(48 * 48 * 4) })),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
    };
  }
}

const chromeMock = {
  runtime: {
    onMessage: { addListener: vi.fn() },
    onInstalled: { addListener: vi.fn() },
    onStartup: { addListener: vi.fn() },
    sendMessage: vi.fn(),
    getURL: vi.fn((p: string) => `chrome-extension://id/${p}`),
    lastError: undefined,
  },
  storage: {
    local: {
      get: vi.fn(),
      set: vi.fn(),
      remove: vi.fn(),
      onChanged: { addListener: vi.fn() },
    },
    onChanged: { addListener: vi.fn() },
  },
  tabs: {
    query: vi.fn(),
    sendMessage: vi.fn(),
    get: vi.fn(),
    onRemoved: { addListener: vi.fn() },
    onUpdated: { addListener: vi.fn() },
    onActivated: { addListener: vi.fn() },
  },
  action: { setIcon: vi.fn(() => Promise.resolve()) },
  commands: { onCommand: { addListener: vi.fn() } },
  windows: { getAll: vi.fn() },
};

vi.stubGlobal('chrome', chromeMock);
vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ blob: () => Promise.resolve(new Blob()) })));
vi.stubGlobal('createImageBitmap', vi.fn(() => Promise.resolve({ width: 48, height: 48 })));
vi.stubGlobal('OffscreenCanvas', MockOffscreenCanvas);
vi.stubGlobal('crypto', { randomUUID: vi.fn(() => 'test-uuid-1234') });

await import('../background/index');

function getListener(mock: ReturnType<typeof vi.fn>, index = 0): (...args: unknown[]) => unknown {
  return mock.mock.calls[index][0] as (...args: unknown[]) => unknown;
}

describe('background GET_TAB_ID handler', () => {
  it('responds with sender tab id and returns true', () => {
    const onMessage = getListener(chromeMock.runtime.onMessage.addListener);
    const sendResponse = vi.fn();
    const result = onMessage({ type: 'GET_TAB_ID' }, { tab: { id: 42 } }, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith({ tabId: 42 });
    expect(result).toBe(true);
  });
});

describe('background onRemoved cleanup', () => {
  beforeEach(() => {
    vi.mocked(chromeMock.storage.local.remove).mockImplementation((_keys, cb) => {
      (cb as (() => void) | undefined)?.();
    });
  });

  it('removes per-tab storage keys', () => {
    const onRemoved = getListener(chromeMock.tabs.onRemoved.addListener, 1);
    onRemoved(42);
    expect(chromeMock.storage.local.remove).toHaveBeenCalledWith(
      ['tab_state_42', 'tab_config_42', 'tab_chat_42', 'tab_session_42'],
      expect.any(Function)
    );
  });
});

describe('background onChanged per-tab icon', () => {
  it('does not call setIcon for unrelated storage keys', () => {
    vi.mocked(chromeMock.action.setIcon).mockClear();
    const onChanged = getListener(chromeMock.storage.onChanged.addListener);
    onChanged({ lists: { newValue: [], oldValue: [] } });
    expect(chromeMock.action.setIcon).not.toHaveBeenCalled();
  });

  it('does not throw for tab_state_ key change', () => {
    vi.mocked(chromeMock.storage.local.get).mockImplementation((_key, cb) => {
      (cb as ((r: Record<string, unknown>) => void) | undefined)?.({});
    });
    const onChanged = getListener(chromeMock.storage.onChanged.addListener);
    expect(() => onChanged({ tab_state_42: { newValue: 'running', oldValue: 'stopped' } })).not.toThrow();
  });
});

describe('background initClientId', () => {
  it('generates client_id on onInstalled when none exists', async () => {
    vi.mocked(chromeMock.storage.local.get).mockImplementation((_key, cb) => {
      (cb as ((r: Record<string, unknown>) => void) | undefined)?.({});
    });
    vi.mocked(chromeMock.storage.local.set).mockImplementation((_obj, cb) => {
      (cb as (() => void) | undefined)?.();
    });
    const onInstalled = getListener(chromeMock.runtime.onInstalled.addListener);
    onInstalled();
    await new Promise((r) => setTimeout(r, 0));
    expect(chromeMock.storage.local.set).toHaveBeenCalledWith(
      expect.objectContaining({ ga_client_id: 'test-uuid-1234' }),
      expect.any(Function)
    );
  });

  it('skips set when client_id already exists', async () => {
    vi.mocked(chromeMock.storage.local.get).mockImplementation((_key, cb) => {
      (cb as ((r: Record<string, unknown>) => void) | undefined)?.({ ga_client_id: 'existing-uuid' });
    });
    vi.mocked(chromeMock.storage.local.set).mockClear();
    const onInstalled = getListener(chromeMock.runtime.onInstalled.addListener);
    onInstalled();
    await new Promise((r) => setTimeout(r, 0));
    expect(chromeMock.storage.local.set).not.toHaveBeenCalledWith(
      expect.objectContaining({ ga_client_id: expect.anything() }),
      expect.any(Function)
    );
  });
});

describe('background commands toggle', () => {
  it('sends STOP when tab_state is running', async () => {
    vi.mocked(chromeMock.windows.getAll).mockResolvedValue([{ id: 1, focused: true }] as chrome.windows.Window[]);
    vi.mocked(chromeMock.tabs.query).mockResolvedValue([{ id: 42 }] as chrome.tabs.Tab[]);
    vi.mocked(chromeMock.storage.local.get).mockResolvedValue({ tab_state_42: 'running' });
    vi.mocked(chromeMock.tabs.sendMessage).mockResolvedValue(undefined);

    const onCommand = getListener(chromeMock.commands.onCommand.addListener);
    await (onCommand as (cmd: string) => Promise<void>)('toggle-sending');

    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(42, { type: 'STOP' });
  });

  it('sends START when tab_state is stopped and config/lists present', async () => {
    const mockConfig = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListIds: ['list-1'] };
    const mockLists = [{ id: 'list-1', name: 'Test', messages: [{ id: 'm1', text: 'hello', weight: 1 }] }];

    vi.mocked(chromeMock.windows.getAll).mockResolvedValue([{ id: 1, focused: true }] as chrome.windows.Window[]);
    vi.mocked(chromeMock.tabs.query).mockResolvedValue([{ id: 99 }] as chrome.tabs.Tab[]);
    vi.mocked(chromeMock.storage.local.get).mockResolvedValue({
      tab_state_99: 'stopped',
      tab_config_99: mockConfig,
      lists: mockLists,
    });
    vi.mocked(chromeMock.tabs.sendMessage).mockResolvedValue(undefined);

    const onCommand = getListener(chromeMock.commands.onCommand.addListener);
    await (onCommand as (cmd: string) => Promise<void>)('toggle-sending');

    expect(chromeMock.tabs.sendMessage).toHaveBeenCalledWith(99, {
      type: 'START',
      payload: {
        config: mockConfig,
        messages: mockLists[0].messages,
        mode: 'random',
      },
    });
  });

  it('ignores unknown commands', async () => {
    vi.mocked(chromeMock.tabs.sendMessage).mockClear();
    const onCommand = getListener(chromeMock.commands.onCommand.addListener);
    await (onCommand as (cmd: string) => Promise<void>)('some-other-command');
    expect(chromeMock.tabs.sendMessage).not.toHaveBeenCalled();
  });
});
