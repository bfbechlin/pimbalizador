import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.stubGlobal('crypto', { randomUUID: () => 'test-id' });

function makeChromeStub() {
  return {
    storage: {
      local: {
        get: vi.fn(),
        set: vi.fn(),
        onChanged: { addListener: vi.fn() },
      },
    },
    runtime: {
      lastError: undefined,
      onMessage: { addListener: vi.fn() },
      sendMessage: vi.fn(),
    },
    tabs: {
      query: vi.fn(),
      sendMessage: vi.fn().mockResolvedValue(undefined),
    },
  };
}

vi.stubGlobal('chrome', makeChromeStub());

const {
  lists,
  config,
  runState,
  chatStatus,
  activeList,
  nextMessagePreview,
  rateWarning,
  isDirty,
  loadFromStorage,
  createList,
  renameList,
  deleteList,
  addMessage,
  editMessage,
  removeMessage,
  moveMessage,
  setConfig,
} = await import('./state');

beforeEach(() => {
  lists.value = [];
  config.value = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListIds: [] };
  runState.value = 'stopped';
  chatStatus.value = 'unknown';
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 42 } as chrome.tabs.Tab]);
});

describe('LIST-01: createList', () => {
  it('adds entry with uuid id and empty messages array', () => {
    createList('My List');
    expect(lists.value).toHaveLength(1);
    expect(lists.value[0]).toEqual({ id: 'test-id', name: 'My List', messages: [] });
  });
});

describe('LIST-02: renameList', () => {
  it('updates list name; other lists untouched', () => {
    lists.value = [
      { id: 'a', name: 'First', messages: [] },
      { id: 'b', name: 'Second', messages: [] },
    ];
    renameList('a', 'Renamed');
    expect(lists.value[0].name).toBe('Renamed');
    expect(lists.value[1].name).toBe('Second');
  });
});

describe('LIST-03: deleteList', () => {
  it('removes list from lists signal', () => {
    lists.value = [{ id: 'a', name: 'A', messages: [] }];
    deleteList('a');
    expect(lists.value).toHaveLength(0);
  });

  it('removes deleted id from activeListIds', () => {
    lists.value = [
      { id: 'a', name: 'A', messages: [] },
      { id: 'b', name: 'B', messages: [] },
    ];
    config.value = { ...config.value, activeListIds: ['a', 'b'] };
    deleteList('a');
    expect(config.value.activeListIds).toEqual(['b']);
  });

  it('activeListIds becomes empty when deleted list was the only active one', () => {
    lists.value = [{ id: 'a', name: 'A', messages: [] }];
    config.value = { ...config.value, activeListIds: ['a'] };
    deleteList('a');
    expect(config.value.activeListIds).toEqual([]);
  });
});

describe('LIST-04: addMessage', () => {
  it('appends MessageItem with uuid id and weight 1', () => {
    lists.value = [{ id: 'list1', name: 'L', messages: [] }];
    addMessage('list1', 'hello');
    expect(lists.value[0].messages).toHaveLength(1);
    expect(lists.value[0].messages[0]).toEqual({ id: 'test-id', text: 'hello', weight: 1 });
  });
});

describe('LIST-05: editMessage', () => {
  it('updates matching item text and weight; others untouched', () => {
    lists.value = [
      {
        id: 'list1',
        name: 'L',
        messages: [
          { id: 'msg1', text: 'original', weight: 1 },
          { id: 'msg2', text: 'other', weight: 2 },
        ],
      },
    ];
    editMessage('list1', 'msg1', { text: 'updated', weight: 5 });
    expect(lists.value[0].messages[0]).toEqual({ id: 'msg1', text: 'updated', weight: 5 });
    expect(lists.value[0].messages[1]).toEqual({ id: 'msg2', text: 'other', weight: 2 });
  });
});

describe('LIST-06: removeMessage', () => {
  it('filters out matching message', () => {
    lists.value = [
      {
        id: 'list1',
        name: 'L',
        messages: [
          { id: 'msg1', text: 'a', weight: 1 },
          { id: 'msg2', text: 'b', weight: 1 },
        ],
      },
    ];
    removeMessage('list1', 'msg1');
    expect(lists.value[0].messages).toHaveLength(1);
    expect(lists.value[0].messages[0].id).toBe('msg2');
  });
});

describe('LIST-07: moveMessage', () => {
  const msgs = () => [
    { id: 'a', text: '1', weight: 1 },
    { id: 'b', text: '2', weight: 1 },
    { id: 'c', text: '3', weight: 1 },
  ];

  it('swaps with previous on up', () => {
    lists.value = [{ id: 'list1', name: 'L', messages: msgs() }];
    moveMessage('list1', 'b', 'up');
    expect(lists.value[0].messages.map((m) => m.id)).toEqual(['b', 'a', 'c']);
  });

  it('swaps with next on down', () => {
    lists.value = [{ id: 'list1', name: 'L', messages: msgs() }];
    moveMessage('list1', 'b', 'down');
    expect(lists.value[0].messages.map((m) => m.id)).toEqual(['a', 'c', 'b']);
  });

  it('no-op at top bound on up', () => {
    lists.value = [{ id: 'list1', name: 'L', messages: msgs() }];
    moveMessage('list1', 'a', 'up');
    expect(lists.value[0].messages.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  it('no-op at bottom bound on down', () => {
    lists.value = [{ id: 'list1', name: 'L', messages: msgs() }];
    moveMessage('list1', 'c', 'down');
    expect(lists.value[0].messages.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('CONF-01..05: setConfig', () => {
  it('merges partial msgsPerMin into config', () => {
    setConfig({ msgsPerMin: 10 });
    expect(config.value.msgsPerMin).toBe(10);
    expect(config.value.variancePct).toBe(20);
  });

  it('merges partial variancePct into config', () => {
    setConfig({ variancePct: 50 });
    expect(config.value.variancePct).toBe(50);
    expect(config.value.msgsPerMin).toBe(2);
  });

  it('merges partial mode into config', () => {
    setConfig({ mode: 'sequential' });
    expect(config.value.mode).toBe('sequential');
  });

  it('merges partial activeListIds into config', () => {
    setConfig({ activeListIds: ['some-id'] });
    expect(config.value.activeListIds).toEqual(['some-id']);
  });
});

describe('CTRL-06: rateWarning', () => {
  it('is true when msgsPerMin > 6', () => {
    setConfig({ msgsPerMin: 7 });
    expect(rateWarning.value).toBe(true);
  });

  it('is false when msgsPerMin <= 6', () => {
    setConfig({ msgsPerMin: 6 });
    expect(rateWarning.value).toBe(false);
  });
});

describe('computed signals', () => {
  it('activeList returns list matching first id in config.activeListIds', () => {
    lists.value = [{ id: 'x', name: 'X', messages: [] }];
    config.value = { ...config.value, activeListIds: ['x'] };
    expect(activeList.value?.id).toBe('x');
  });

  it('activeList returns null when no match', () => {
    lists.value = [];
    config.value = { ...config.value, activeListIds: ['missing'] };
    expect(activeList.value).toBeNull();
  });

  it('nextMessagePreview returns first message text of activeList', () => {
    lists.value = [{ id: 'x', name: 'X', messages: [{ id: 'm1', text: 'first msg', weight: 1 }] }];
    config.value = { ...config.value, activeListIds: ['x'] };
    expect(nextMessagePreview.value).toBe('first msg');
  });

  it('nextMessagePreview returns null when no active list', () => {
    lists.value = [];
    config.value = { ...config.value, activeListIds: [] };
    expect(nextMessagePreview.value).toBeNull();
  });
});

describe('DIRTY-01..02: isDirty deep comparison', () => {
  beforeEach(async () => {
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 42 } as chrome.tabs.Tab]);
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => {
      cb?.({});
    });
    await loadFromStorage();
    isDirty.value = false;
  });

  it('isDirty stays false when config assigned same values', () => {
    const original = JSON.stringify(config.value);
    config.value = JSON.parse(original);
    expect(isDirty.value).toBe(false);
  });

  it('isDirty becomes true when msgsPerMin changes', () => {
    setConfig({ msgsPerMin: config.value.msgsPerMin + 1 });
    expect(isDirty.value).toBe(true);
  });
});

describe('SYNC-01: loadFromStorage reads tab_state_${activeTabId}', () => {
  it('sets runState from tab_state_42', async () => {
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 42 } as chrome.tabs.Tab]);
    vi.mocked(chrome.storage.local.get).mockImplementation((key, cb) => {
      if (key === 'tab_state_42') cb?.({ tab_state_42: 'running' });
      else if (key === 'tab_config_42') cb?.({});
      else if (key === 'tab_chat_42') cb?.({});
      else cb?.({});
    });
    await loadFromStorage();
    expect(runState.value).toBe('running');
  });
});

describe('SYNC-02: loadFromStorage reads tab_chat_${activeTabId}', () => {
  it('sets chatStatus from tab_chat_42', async () => {
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 42 } as chrome.tabs.Tab]);
    vi.mocked(chrome.storage.local.get).mockImplementation((key, cb) => {
      if (key === 'tab_chat_42') cb?.({ tab_chat_42: 'active' });
      else cb?.({});
    });
    await loadFromStorage();
    expect(chatStatus.value).toBe('active');
  });
});

describe('SYNC-03: onChanged updates signals for active tab only', () => {
  it('updates runState when onChanged fires for active tab key', async () => {
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 42 } as chrome.tabs.Tab]);
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => cb?.({}));
    await loadFromStorage();

    const onChangedListener = vi.mocked(chrome.storage.local.onChanged.addListener).mock
      .calls[0]?.[0];
    expect(onChangedListener).toBeDefined();

    runState.value = 'stopped';
    onChangedListener({ tab_state_42: { newValue: 'running' } });
    expect(runState.value).toBe('running');

    onChangedListener({ tab_state_99: { newValue: 'stopped' } });
    expect(runState.value).toBe('running');
  });

  it('ignores config changes from other tabs', async () => {
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 42 } as chrome.tabs.Tab]);
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => cb?.({}));
    await loadFromStorage();

    config.value = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListIds: [] };

    const onChangedListener = vi.mocked(chrome.storage.local.onChanged.addListener).mock
      .calls[0]?.[0];
    onChangedListener({
      tab_config_99: {
        newValue: { msgsPerMin: 10, variancePct: 20, mode: 'random', activeListIds: [] },
      },
    });

    expect(config.value.msgsPerMin).toBe(2);
  });
});

describe('loadFromStorage defaults when no active tab', () => {
  it('sets stopped and unknown when tab has no id', async () => {
    vi.mocked(chrome.tabs.query).mockResolvedValue([{} as chrome.tabs.Tab]);
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => cb?.({}));
    await loadFromStorage();
    expect(runState.value).toBe('stopped');
    expect(chatStatus.value).toBe('unknown');
  });
});
