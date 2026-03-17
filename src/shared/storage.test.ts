import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getStorageKey, setStorageKey } from './storage';

describe('storage wrapper', () => {
  beforeEach(() => {
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          get: vi.fn(),
          set: vi.fn(),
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

  it('getStorageKey runState resolves undefined when key absent', async () => {
    vi.mocked(chrome.storage.local.get).mockImplementation((_key, cb) => {
      cb?.({});
    });
    const result = await getStorageKey('runState');
    expect(result).toBeUndefined();
  });

  it('setStorageKey runState calls chrome.storage.local.set with { runState: running }', async () => {
    vi.mocked(chrome.storage.local.set).mockImplementation((_obj, cb) => {
      cb?.();
    });
    await setStorageKey('runState', 'running');
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ runState: 'running' }, expect.any(Function));
  });

  it('setStorageKey lists calls chrome.storage.local.set with correct key', async () => {
    const lists = [{ id: '1', name: 'Test', messages: [] }];
    vi.mocked(chrome.storage.local.set).mockImplementation((_obj, cb) => {
      cb?.();
    });
    await setStorageKey('lists', lists);
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ lists }, expect.any(Function));
  });

  it('setStorageKey config calls chrome.storage.local.set with { config }', async () => {
    const config = { msgsPerMin: 10, variancePct: 20, mode: 'random' as const, activeListIds: ['abc'] };
    vi.mocked(chrome.storage.local.set).mockImplementation((_obj, cb) => {
      cb?.();
    });
    await setStorageKey('config', config);
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ config }, expect.any(Function));
  });
});
