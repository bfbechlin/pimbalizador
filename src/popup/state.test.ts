import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.stubGlobal('crypto', { randomUUID: () => 'test-id' });

describe('popup state', () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', {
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
    });
  });

  describe('LIST-01: createList', () => {
    it.todo('adds entry with uuid id and empty messages array');
  });

  describe('LIST-02: renameList', () => {
    it.todo('updates list name; other lists untouched');
  });

  describe('LIST-03: deleteList', () => {
    it.todo('removes list from lists signal');
    it.todo('sets activeListId to next list id when deleted list was active');
    it.todo('sets activeListId to empty string when no lists remain');
  });

  describe('LIST-04: addMessage', () => {
    it.todo('appends MessageItem with uuid id and weight 1');
  });

  describe('LIST-05: editMessage', () => {
    it.todo('updates matching item text and weight; others untouched');
  });

  describe('LIST-06: removeMessage', () => {
    it.todo('filters out matching message');
  });

  describe('LIST-07: moveMessage', () => {
    it.todo('swaps with previous on up');
    it.todo('swaps with next on down');
    it.todo('no-op at top bound on up');
    it.todo('no-op at bottom bound on down');
  });

  describe('LIST-08: exportList', () => {
    it.todo('returns JSON string parseable back to MessageList shape');
  });

  describe('LIST-09: importList', () => {
    it.todo('appends new MessageList with fresh UUIDs');
    it.todo('ignores invalid JSON');
  });

  describe('CONF-01..05: setConfig', () => {
    it.todo('merges partial msgsPerMin into config');
    it.todo('merges partial variancePct into config');
    it.todo('merges partial mode into config');
    it.todo('merges partial activeListId into config');
  });

  describe('CTRL-06: rateWarning', () => {
    it.todo('is true when msgsPerMin > 6');
    it.todo('is false when msgsPerMin <= 6');
  });

  describe('computed signals', () => {
    it.todo('activeList returns list matching config.activeListId');
    it.todo('activeList returns null when no match');
    it.todo('nextMessagePreview returns first message text of activeList');
    it.todo('nextMessagePreview returns null when no active list');
  });
});
