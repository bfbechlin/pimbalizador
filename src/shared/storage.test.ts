import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getStorageKey,
  setStorageKey,
  getTabStorageKey,
  setTabStorageKey,
  removeTabStorageKeys,
} from './storage';

describe('storage wrapper', () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(),
          set: vi.fn(),
          remove: vi.fn(),
          onChanged: { addListener: vi.fn() },
        },
      },
      runtime: { lastError: undefined },
    });
  });

  it('getStorageKey lists resolves with value from chrome.storage.local.get', async () => {
    const mockLists = [{ id: '1', name: 'Test', messages: [] }];
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => {
      cb?.({ lists: mockLists });
    });
    const result = await getStorageKey('lists');
    expect(result).toEqual(mockLists);
  });

  it('getStorageKey debug resolves undefined when key absent', async () => {
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => {
      cb?.({});
    });
    const result = await getStorageKey('debug');
    expect(result).toBeUndefined();
  });

  it('setStorageKey lists calls chrome.storage.local.set with correct key', async () => {
    const lists = [{ id: '1', name: 'Test', messages: [] }];
    vi.mocked(chrome.storage.local.set).mockImplementation((_obj, cb) => {
      cb?.();
    });
    await setStorageKey('lists', lists);
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ lists }, expect.any(Function));
  });

  describe('getTabStorageKey', () => {
    it('resolves with value', async () => {
      vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => {
        cb?.({ tab_state_42: 'running' });
      });
      const result = await getTabStorageKey<string>('tab_state_42');
      expect(result).toBe('running');
    });

    it('resolves undefined when key absent', async () => {
      vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => {
        cb?.({});
      });
      const result = await getTabStorageKey<string>('tab_state_42');
      expect(result).toBeUndefined();
    });
  });

  describe('setTabStorageKey', () => {
    it('calls chrome.storage.local.set with dynamic key', async () => {
      vi.mocked(chrome.storage.local.set).mockImplementation((_obj, cb) => {
        cb?.();
      });
      await setTabStorageKey('tab_state_42', 'running');
      expect(chrome.storage.local.set).toHaveBeenCalledWith(
        { tab_state_42: 'running' },
        expect.any(Function),
      );
    });
  });

  describe('removeTabStorageKeys', () => {
    it('calls chrome.storage.local.remove with key array', async () => {
      vi.mocked(chrome.storage.local.remove).mockImplementation((_keys, cb) => {
        cb?.();
      });
      await removeTabStorageKeys(['tab_state_42', 'tab_config_42', 'tab_chat_42']);
      expect(chrome.storage.local.remove).toHaveBeenCalledWith(
        ['tab_state_42', 'tab_config_42', 'tab_chat_42'],
        expect.any(Function),
      );
    });
  });
});
