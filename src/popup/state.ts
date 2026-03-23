import { signal, computed, effect } from '@preact/signals';
import type { MessageList, MessageItem, SendConfig, ChatStatus } from '../shared/types';
import { tabStateKey, tabConfigKey, tabChatKey } from '../shared/types';
import {
  getStorageKey,
  setStorageKey,
  getTabStorageKey,
  setTabStorageKey,
} from '../shared/storage';
import { onStatusMessage, sendToContent } from '../shared/messaging';

export const SAFE_MSGS_PER_MIN = 6;

export const lists = signal<MessageList[]>([]);
export const config = signal<SendConfig>({
  msgsPerMin: 2,
  variancePct: 20,
  mode: 'random',
  activeListIds: [],
});
export const runState = signal<'running' | 'stopped'>('stopped');
export const chatStatus = signal<ChatStatus>('unknown');
export const isDirty = signal(false);
export const isSaving = signal(false);
export const nextSendAt = signal<number | null>(null);
export const nextMessageText = signal<string | null>(null);

export const activeList = computed(
  () => lists.value.find((l) => config.value.activeListIds.includes(l.id)) ?? null,
);

export const activeLists = computed(() =>
  lists.value.filter((l) => config.value.activeListIds.includes(l.id)),
);

export const nextMessagePreview = computed(
  () => nextMessageText.value ?? activeList.value?.messages[0]?.text ?? null,
);

export const rateWarning = computed(() => config.value.msgsPerMin > SAFE_MSGS_PER_MIN);

let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let savedListsJson = '[]';
let savedConfigJson = JSON.stringify(config.value);
let activeTabId: number | null = null;
export { activeTabId };

function scheduleSave() {
  if (!loaded) return;
  const listsJson = JSON.stringify(lists.value);
  const configJson = JSON.stringify(config.value);
  if (listsJson === savedListsJson && configJson === savedConfigJson) return;
  isDirty.value = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    isSaving.value = true;
    const saves: Promise<void>[] = [setStorageKey('lists', lists.value)];
    if (activeTabId) {
      saves.push(setTabStorageKey(tabConfigKey(activeTabId), config.value));
    }
    await Promise.all(saves);
    savedListsJson = JSON.stringify(lists.value);
    savedConfigJson = JSON.stringify(config.value);
    isSaving.value = false;
    isDirty.value = false;
    saveTimer = null;
  }, 2000);
}

effect(() => {
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  lists.value;
  scheduleSave();
});
effect(() => {
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  config.value;
  scheduleSave();
});

export async function loadFromStorage(): Promise<void> {
  loaded = false;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id ?? null;

  const storedLists = await getStorageKey('lists');
  lists.value = storedLists ?? [];

  if (activeTabId) {
    const [storedConfig, storedRunState, storedChat] = await Promise.all([
      getTabStorageKey<SendConfig>(tabConfigKey(activeTabId)),
      getTabStorageKey<'running' | 'stopped'>(tabStateKey(activeTabId)),
      getTabStorageKey<ChatStatus>(tabChatKey(activeTabId)),
    ]);
    if (storedConfig) {
      const raw = storedConfig as SendConfig & { activeListId?: string };
      if (!Array.isArray(raw.activeListIds)) {
        raw.activeListIds = raw.activeListId ? [raw.activeListId] : [];
      }
      delete (raw as { activeListId?: string }).activeListId;
      config.value = raw as SendConfig;
    } else {
      config.value = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListIds: [] };
    }
    runState.value = storedRunState ?? 'stopped';
    chatStatus.value = storedChat ?? 'unknown';
  } else {
    config.value = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListIds: [] };
    runState.value = 'stopped';
    chatStatus.value = 'unknown';
  }

  savedListsJson = JSON.stringify(lists.value);
  savedConfigJson = JSON.stringify(config.value);
  loaded = true;

  if (runState.value === 'running') {
    sendToContent({ type: 'GET_STATUS' });
  }
}

chrome.storage.local.onChanged.addListener(
  (changes: Record<string, chrome.storage.StorageChange>) => {
    if (changes.lists) lists.value = changes.lists.newValue ?? [];
    if (activeTabId) {
      const stateKey = tabStateKey(activeTabId);
      const configKey = tabConfigKey(activeTabId);
      const chatKey = tabChatKey(activeTabId);
      if (changes[stateKey]) runState.value = changes[stateKey].newValue ?? 'stopped';
      if (changes[configKey]) {
        const newVal = changes[configKey].newValue;
        if (!newVal) {
          config.value = { msgsPerMin: 2, variancePct: 20, mode: 'random', activeListIds: [] };
        } else {
          const raw = newVal as SendConfig & { activeListId?: string };
          if (!Array.isArray(raw.activeListIds)) {
            raw.activeListIds = raw.activeListId ? [raw.activeListId] : [];
          }
          delete (raw as { activeListId?: string }).activeListId;
          config.value = raw as SendConfig;
        }
      }
      if (changes[chatKey]) chatStatus.value = changes[chatKey].newValue ?? 'unknown';
    }
  },
);

onStatusMessage((msg) => {
  chatStatus.value = msg.status === 'slow-mode-wait' ? 'active' : msg.status;
  if (msg.next_send_at !== undefined) nextSendAt.value = msg.next_send_at;
  if (msg.next_message !== undefined) nextMessageText.value = msg.next_message;
});

effect(() => {
  if (runState.value === 'stopped') {
    nextSendAt.value = null;
    nextMessageText.value = null;
  }
});

export function createList(name: string, id = crypto.randomUUID()): void {
  lists.value = [...lists.value, { id, name, messages: [] }];
}

export function renameList(id: string, name: string): void {
  lists.value = lists.value.map((l) => (l.id === id ? { ...l, name } : l));
}

export function deleteList(id: string): void {
  lists.value = lists.value.filter((l) => l.id !== id);
  if (config.value.activeListIds.includes(id)) {
    config.value = {
      ...config.value,
      activeListIds: config.value.activeListIds.filter((aid) => aid !== id),
    };
  }
}

export function addMessage(listId: string, text: string): void {
  const item: MessageItem = { id: crypto.randomUUID(), text, weight: 1 };
  lists.value = lists.value.map((l) =>
    l.id === listId ? { ...l, messages: [...l.messages, item] } : l,
  );
}

export function editMessage(
  listId: string,
  msgId: string,
  patch: { text?: string; weight?: number },
): void {
  lists.value = lists.value.map((l) =>
    l.id === listId
      ? {
          ...l,
          messages: l.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
        }
      : l,
  );
}

export function removeMessage(listId: string, msgId: string): void {
  lists.value = lists.value.map((l) =>
    l.id === listId ? { ...l, messages: l.messages.filter((m) => m.id !== msgId) } : l,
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

export function setConfig(partial: Partial<SendConfig>): void {
  config.value = { ...config.value, ...partial };
}
