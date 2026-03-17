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
  createList,
  renameList,
  deleteList,
  addMessage,
  editMessage,
  removeMessage,
  moveMessage,
  exportList,
  importList,
  setConfig,
} = await import('./state');

beforeEach(() => {
  lists.value = [];
  config.value = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListId: '' };
  runState.value = 'stopped';
  chatStatus.value = 'unknown';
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

  it('sets activeListId to next list id when deleted list was active', () => {
    lists.value = [
      { id: 'a', name: 'A', messages: [] },
      { id: 'b', name: 'B', messages: [] },
    ];
    config.value = { ...config.value, activeListId: 'a' };
    deleteList('a');
    expect(config.value.activeListId).toBe('b');
  });

  it('sets activeListId to empty string when no lists remain', () => {
    lists.value = [{ id: 'a', name: 'A', messages: [] }];
    config.value = { ...config.value, activeListId: 'a' };
    deleteList('a');
    expect(config.value.activeListId).toBe('');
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

describe('LIST-08: exportList', () => {
  it('returns JSON string parseable back to MessageList shape', () => {
    const list = { id: 'list1', name: 'Test', messages: [{ id: 'm1', text: 'hi', weight: 1 }] };
    const json = exportList(list);
    const parsed = JSON.parse(json);
    expect(parsed).toEqual(list);
  });
});

describe('LIST-09: importList', () => {
  it('appends new MessageList with fresh UUIDs', () => {
    const source = {
      id: 'old-id',
      name: 'Imported',
      messages: [{ id: 'old-msg', text: 'hello', weight: 2 }],
    };
    importList(JSON.stringify(source));
    expect(lists.value).toHaveLength(1);
    expect(lists.value[0].id).toBe('test-id');
    expect(lists.value[0].name).toBe('Imported');
    expect(lists.value[0].messages[0].id).toBe('test-id');
    expect(lists.value[0].messages[0].text).toBe('hello');
    expect(lists.value[0].messages[0].weight).toBe(2);
  });

  it('ignores invalid JSON', () => {
    importList('not-valid-json');
    expect(lists.value).toHaveLength(0);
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

  it('merges partial activeListId into config', () => {
    setConfig({ activeListId: 'some-id' });
    expect(config.value.activeListId).toBe('some-id');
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
  it('activeList returns list matching config.activeListId', () => {
    lists.value = [{ id: 'x', name: 'X', messages: [] }];
    config.value = { ...config.value, activeListId: 'x' };
    expect(activeList.value?.id).toBe('x');
  });

  it('activeList returns null when no match', () => {
    lists.value = [];
    config.value = { ...config.value, activeListId: 'missing' };
    expect(activeList.value).toBeNull();
  });

  it('nextMessagePreview returns first message text of activeList', () => {
    lists.value = [
      { id: 'x', name: 'X', messages: [{ id: 'm1', text: 'first msg', weight: 1 }] },
    ];
    config.value = { ...config.value, activeListId: 'x' };
    expect(nextMessagePreview.value).toBe('first msg');
  });

  it('nextMessagePreview returns null when no active list', () => {
    lists.value = [];
    config.value = { ...config.value, activeListId: '' };
    expect(nextMessagePreview.value).toBeNull();
  });
});
