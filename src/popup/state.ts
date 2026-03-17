import { signal, computed, effect } from '@preact/signals';
import type { MessageList, MessageItem, SendConfig } from '../shared/types';
import { getStorageKey, setStorageKey } from '../shared/storage';
import { onStatusMessage } from '../shared/messaging';

export const SAFE_MSGS_PER_MIN = 6;

export const lists = signal<MessageList[]>([]);
export const config = signal<SendConfig>({
  msgsPerMin: 2,
  variancePct: 20,
  mode: 'random',
  activeListId: '',
});
export const runState = signal<'running' | 'stopped'>('stopped');
export const chatStatus = signal<'active' | 'not-found' | 'error' | 'unknown'>('unknown');

export const activeList = computed(() =>
  lists.value.find((l) => l.id === config.value.activeListId) ?? null
);

export const nextMessagePreview = computed(
  () => activeList.value?.messages[0]?.text ?? null
);

export const rateWarning = computed(() => config.value.msgsPerMin > SAFE_MSGS_PER_MIN);

let loaded = false;

effect(() => {
  if (!loaded) return;
  setStorageKey('lists', lists.value);
});

effect(() => {
  if (!loaded) return;
  setStorageKey('config', config.value);
});

export async function loadFromStorage(): Promise<void> {
  const [storedLists, storedConfig, storedRunState] = await Promise.all([
    getStorageKey('lists'),
    getStorageKey('config'),
    getStorageKey('runState'),
  ]);
  if (storedLists !== undefined) lists.value = storedLists;
  if (storedConfig !== undefined) config.value = storedConfig;
  if (storedRunState !== undefined) runState.value = storedRunState;
  loaded = true;
}

chrome.storage.local.onChanged.addListener((changes: Record<string, chrome.storage.StorageChange>) => {
  if (changes.runState) runState.value = changes.runState.newValue;
  if (changes.lists) lists.value = changes.lists.newValue;
  if (changes.config) config.value = changes.config.newValue;
});

onStatusMessage((msg) => {
  chatStatus.value = msg.status === 'slow-mode-wait' ? 'active' : msg.status;
});

export function createList(name: string): void {
  lists.value = [...lists.value, { id: crypto.randomUUID(), name, messages: [] }];
}

export function renameList(id: string, name: string): void {
  lists.value = lists.value.map((l) => (l.id === id ? { ...l, name } : l));
}

export function deleteList(id: string): void {
  const remaining = lists.value.filter((l) => l.id !== id);
  lists.value = remaining;
  if (config.value.activeListId === id) {
    config.value = { ...config.value, activeListId: remaining[0]?.id ?? '' };
  }
}

export function addMessage(listId: string, text: string): void {
  const item: MessageItem = { id: crypto.randomUUID(), text, weight: 1 };
  lists.value = lists.value.map((l) =>
    l.id === listId ? { ...l, messages: [...l.messages, item] } : l
  );
}

export function editMessage(
  listId: string,
  msgId: string,
  patch: { text?: string; weight?: number }
): void {
  lists.value = lists.value.map((l) =>
    l.id === listId
      ? {
          ...l,
          messages: l.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
        }
      : l
  );
}

export function removeMessage(listId: string, msgId: string): void {
  lists.value = lists.value.map((l) =>
    l.id === listId ? { ...l, messages: l.messages.filter((m) => m.id !== msgId) } : l
  );
}

export function moveMessage(listId: string, msgId: string, direction: 'up' | 'down'): void {
  lists.value = lists.value.map((l) => {
    if (l.id !== listId) return l;
    const msgs = [...l.messages];
    const idx = msgs.findIndex((m) => m.id === msgId);
    if (idx === -1) return l;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= msgs.length) return l;
    [msgs[idx], msgs[swapIdx]] = [msgs[swapIdx], msgs[idx]];
    return { ...l, messages: msgs };
  });
}

export function exportList(list: MessageList): string {
  return JSON.stringify(list);
}

export function importList(jsonString: string): void {
  try {
    const parsed = JSON.parse(jsonString) as MessageList;
    if (!parsed.name || !Array.isArray(parsed.messages)) return;
    const newList: MessageList = {
      id: crypto.randomUUID(),
      name: parsed.name,
      messages: parsed.messages.map((m) => ({
        id: crypto.randomUUID(),
        text: String(m.text ?? ''),
        weight: typeof m.weight === 'number' ? m.weight : 1,
      })),
    };
    lists.value = [...lists.value, newList];
  } catch {
    // invalid JSON — ignore
  }
}

export function setConfig(partial: Partial<SendConfig>): void {
  config.value = { ...config.value, ...partial };
}
