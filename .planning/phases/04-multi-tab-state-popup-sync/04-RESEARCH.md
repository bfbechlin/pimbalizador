# Phase 4: Multi-Tab State + Popup Sync - Research

**Researched:** 2026-03-17
**Domain:** Chrome Extension MV3 — per-tab storage keying, service worker tab event handling, popup reactive sync
**Confidence:** HIGH

## Summary

Phase 4 is a refactor of the storage schema and communication layer to scope state by tab ID. Currently `runState` and `config` are global keys in `chrome.storage.local`; multiple YouTube Live tabs share one state object, causing interference. The fix is mechanical: rename keys to `tab_state_${tabId}` and `tab_config_${tabId}`, have the content script know its own `tabId`, have the background script clean up on `chrome.tabs.onRemoved`, and have the popup query the active tab ID before reading storage.

The popup sync refactor (SYNC-01/02/03) piggybacks on the same storage change: once state is per-tab, the popup reads `tab_state_${activeTabId}` on open and listens to `chrome.storage.onChanged` for that key. No new IPC mechanism is needed — the existing `chrome.storage.onChanged` listener in `state.ts` already wires UI updates; it just needs to filter by the correct per-tab key.

The hardest subtlety is that the content script does not have direct access to its own tab ID via a simple global — it must call `chrome.runtime.sendMessage` or use `chrome.tabs.getCurrent()` (which returns `undefined` in content scripts). The correct approach is `chrome.runtime.sendMessage({ type: 'GET_TAB_ID' })` from the content script and have the background respond with `sender.tab.id`, OR use the `tabs` permission with `chrome.tabs.query({ active: true, currentWindow: true })` from the popup.

**Primary recommendation:** Add `GET_TAB_ID` message type; content script requests its tabId from background on init, stores it in module scope, uses it for all `tab_state_${tabId}` and `tab_config_${tabId}` writes. Popup uses `chrome.tabs.query({ active: true, currentWindow: true })` to get the active tabId before reading per-tab keys.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| TAB-01 | Content script stores run state per tab (`tab_state_${tabId}`) | Content scripts can't access `chrome.tabs.getCurrent()` — must get tabId from background via message on init |
| TAB-02 | Config stored per tab (`tab_config_${tabId}`) | Same tabId discovery mechanism; popup must write to per-tab config key on START |
| TAB-03 | Multiple tabs run loops independently without conflict | Loop lives in content script already (one per tab context); conflict is purely storage key collision — eliminated by per-tab keys |
| TAB-04 | Background cleans up storage on tab close (`chrome.tabs.onRemoved`) | `chrome.tabs.onRemoved` fires in background; `chrome.storage.local.remove([...keys])` accepts array of string keys |
| TAB-05 | Lists remain global (not per-tab) | Lists key stays as `lists`; only `runState` → `tab_state_${tabId}`, `config` → `tab_config_${tabId}` |
| SYNC-01 | Popup reads running/stopped from storage on open for active tab | `chrome.tabs.query({ active:true, currentWindow:true })` → get tabId → `getStorageKey(`tab_state_${tabId}`)` |
| SYNC-02 | Popup reads chat status from storage on open | Chat status (`chatStatus`) must also be persisted to storage per tab (`tab_chat_${tabId}`) so popup can read it on open without waiting for a STATUS message |
| SYNC-03 | Popup listens to `chrome.storage.onChanged` for real-time updates | Existing listener in `state.ts` line 89 handles this; extend to watch `tab_state_*` and `tab_config_*` keys for the active tab |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| chrome.storage.local | MV3 built-in | Per-tab key storage | Already in use; no new dep needed |
| chrome.tabs.onRemoved | MV3 built-in | Tab close cleanup | The canonical hook for tab lifecycle |
| chrome.runtime.onMessage | MV3 built-in | Content → background tabId handshake | Only way content script learns its tabId |
| @preact/signals | 2.8.2 | Reactive popup state | Already in use |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| chrome.tabs.query | MV3 built-in | Popup gets active tabId | Called in `loadFromStorage()` before reading per-tab keys |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| GET_TAB_ID message | Inject tabId via `scripting.executeScript` args | More complex; message approach is simpler |
| Storage per tab | In-memory Map in background | Lost on service worker restart — storage is durable |

## Architecture Patterns

### Recommended Storage Key Layout
```
chrome.storage.local keys:
  lists                     — global, unchanged
  debug                     — global, unchanged
  tab_state_${tabId}        — 'running' | 'stopped'
  tab_config_${tabId}       — SendConfig
  tab_chat_${tabId}         — 'active' | 'not-found' | 'error' | 'unknown'
```

### Recommended Project Structure (changes only)
```
src/
├── shared/
│   ├── types.ts            — add TabState, TabConfig types; update StorageSchema
│   ├── storage.ts          — add getTabKey(), getTabStorageKey(), setTabStorageKey()
│   └── messages.ts         — add GET_TAB_ID / TAB_ID_RESPONSE message types
├── content/
│   └── index.ts            — on init: request tabId from background; use for all state writes
├── background/
│   └── index.ts            — handle GET_TAB_ID; handle onRemoved to clear tab_* keys
└── popup/
    └── state.ts            — loadFromStorage() gets active tabId first; onChanged filters per-tab keys
```

### Pattern 1: Content Script TabId Discovery
**What:** Content scripts cannot call `chrome.tabs.getCurrent()` (returns undefined). They must ask the background.
**When to use:** Any time content script needs to know its own tabId.
**Example:**
```typescript
// content/index.ts — on init
let myTabId: number | null = null;

chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
  myTabId = response?.tabId ?? null;
});

// background/index.ts
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_TAB_ID') {
    sendResponse({ tabId: sender.tab?.id });
    return true;
  }
});
```

### Pattern 2: Tab Cleanup on onRemoved
**What:** Background removes all per-tab storage keys when a tab closes.
**When to use:** TAB-04. Also call on `onUpdated` (loading state) to handle navigation.
**Example:**
```typescript
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.local.remove([
    `tab_state_${tabId}`,
    `tab_config_${tabId}`,
    `tab_chat_${tabId}`,
  ]);
});
```

### Pattern 3: Popup Reads Active Tab State
**What:** Popup gets current tabId before reading per-tab storage keys.
**When to use:** In `loadFromStorage()` — called once on popup open.
**Example:**
```typescript
export async function loadFromStorage(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tab?.id;
  const [storedLists, storedConfig, storedRunState, storedChat] = await Promise.all([
    getStorageKey('lists'),
    tabId ? chrome.storage.local.get(`tab_config_${tabId}`) : Promise.resolve(undefined),
    tabId ? chrome.storage.local.get(`tab_state_${tabId}`) : Promise.resolve(undefined),
    tabId ? chrome.storage.local.get(`tab_chat_${tabId}`) : Promise.resolve(undefined),
  ]);
  // ...
}
```

### Pattern 4: Reactive onChanged Filtering
**What:** `chrome.storage.onChanged` fires for ALL storage changes; popup must filter to the active tab's keys.
**When to use:** SYNC-03 — existing listener in `state.ts` must be scoped.
**Example:**
```typescript
let activeTabId: number | null = null; // set during loadFromStorage

chrome.storage.local.onChanged.addListener((changes) => {
  if (changes['lists']) lists.value = changes['lists'].newValue ?? [];
  if (activeTabId) {
    const stateKey = `tab_state_${activeTabId}`;
    const configKey = `tab_config_${activeTabId}`;
    const chatKey = `tab_chat_${activeTabId}`;
    if (changes[stateKey]) runState.value = changes[stateKey].newValue ?? 'stopped';
    if (changes[configKey]) config.value = changes[configKey].newValue ?? defaultConfig;
    if (changes[chatKey]) chatStatus.value = changes[chatKey].newValue ?? 'unknown';
  }
});
```

### Anti-Patterns to Avoid
- **Global `runState` key still written by content script:** After refactor, content script must never write to the global `runState` key. Background must NOT listen on `changes.runState` for icon state — must switch to `changes[tab_state_${tabId}]`.
- **Popup writes `config` globally:** Currently popup `state.ts` `scheduleSave()` writes global `config`. Post-refactor, it must write to `tab_config_${activeTabId}` for per-tab config. Lists stay global.
- **Background icon logic breaks:** `background/index.ts` currently reads `changes.runState` to update icon. Must migrate to per-tab state key.
- **`chrome.tabs.onRemoved` already used:** Background already calls `tabStatus.delete(tabId)` on `onRemoved`. Extend this same handler — don't add a second listener.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Content script tabId | Injecting tabId via URL params or custom attributes | `GET_TAB_ID` message to background | Background always has `sender.tab.id`; clean, no DOM pollution |
| Storage cleanup timer | Periodic scan for orphaned `tab_*` keys | `chrome.tabs.onRemoved` + `onUpdated` | Event-driven; no polling needed |
| Cross-tab state sync | Custom BroadcastChannel or SharedWorker | `chrome.storage.onChanged` | Already available; works across extension contexts |

## Common Pitfalls

### Pitfall 1: Storage Schema Type Safety Breaks
**What goes wrong:** `StorageSchema` currently has typed keys (`lists`, `config`, `runState`). Per-tab keys are dynamic strings — `getStorageKey` / `setStorageKey` won't accept them.
**Why it happens:** The existing typed wrapper uses `keyof StorageSchema`.
**How to avoid:** Add separate `getTabStorageKey<K>(tabId, key)` helper that uses raw `chrome.storage.local.get/set` with a dynamic key string. Keep the typed wrappers for global keys.
**Warning signs:** TypeScript errors on `getStorageKey('tab_state_123')` — expected.

### Pitfall 2: Popup Has No TabId When Not on YouTube
**What goes wrong:** `chrome.tabs.query` returns the active tab, which may not be YouTube. Popup must handle `tabId = undefined` gracefully — show "not on a live" state, not crash.
**Why it happens:** User opens popup from any tab.
**How to avoid:** Null-check tabId after query; default `runState` to `'stopped'`, `chatStatus` to `'unknown'` when no tabId.

### Pitfall 3: Background Icon Logic Tied to Global runState
**What goes wrong:** `background/index.ts` line 33-38 reads `changes.runState` to decide icon color. After refactor this key is gone — icon never updates.
**Why it happens:** Storage key rename without updating all listeners.
**How to avoid:** Migrate icon logic to watch `tab_state_${tabId}` — content script STATUS message already provides tabId via `sender.tab.id`, so background has tabId context when updating icon.

### Pitfall 4: Content Script Sends START Before tabId Known
**What goes wrong:** `GET_TAB_ID` is async; if user triggers START before response returns, tabId is null, state written to wrong key.
**Why it happens:** Race condition on content script init.
**How to avoid:** Content script buffers START until tabId is resolved, or requests tabId synchronously in the START handler.

### Pitfall 5: Popup's scheduleSave Writes Global Config
**What goes wrong:** After refactor, popup `scheduleSave()` still writes to `config` global key. Content script reads `tab_config_${tabId}` — mismatch.
**Why it happens:** `scheduleSave` in `state.ts` hardcodes `setStorageKey('config', ...)`.
**How to avoid:** `scheduleSave` must write to `tab_config_${activeTabId}` for config, `lists` for lists. Must await tabId resolution before enabling saves.

### Pitfall 6: onChanged Listener Fires for Other Tabs' Keys
**What goes wrong:** Tab A's state change triggers popup of Tab B's popup (if both open).
**Why it happens:** `chrome.storage.onChanged` is global — fires for all keys.
**How to avoid:** Filter by `activeTabId` (Pattern 4 above). Each popup instance holds its own `activeTabId`.

## Code Examples

### Storage Helper for Dynamic Tab Keys
```typescript
// shared/storage.ts addition
export function getTabStorageKey<V>(key: string): Promise<V | undefined> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(key, (result) => {
      if (chrome.runtime.lastError) { reject(chrome.runtime.lastError); return; }
      resolve(result[key] as V | undefined);
    });
  });
}

export function setTabStorageKey(key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [key]: value }, () => {
      if (chrome.runtime.lastError) { reject(chrome.runtime.lastError); return; }
      resolve();
    });
  });
}

export function removeTabStorageKeys(keys: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove(keys, () => {
      if (chrome.runtime.lastError) { reject(chrome.runtime.lastError); return; }
      resolve();
    });
  });
}
```

### Updated StorageSchema (global keys only)
```typescript
export interface StorageSchema {
  lists: MessageList[];
  debug: boolean;
}

export interface TabState {
  runState: 'running' | 'stopped';
  config: SendConfig;
  chatStatus: 'active' | 'not-found' | 'error' | 'unknown';
}

export function tabStateKey(tabId: number) { return `tab_state_${tabId}`; }
export function tabConfigKey(tabId: number) { return `tab_config_${tabId}`; }
export function tabChatKey(tabId: number) { return `tab_chat_${tabId}`; }
```

### Messages Extension
```typescript
// shared/messages.ts additions
export type ToBackground =
  | { type: 'GET_TAB_ID' };

export type FromBackground =
  | { type: 'TAB_ID_RESPONSE'; tabId: number };
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Global `runState` key | `tab_state_${tabId}` | Phase 4 | Enables independent loops per tab |
| Global `config` key | `tab_config_${tabId}` | Phase 4 | Each tab has its own send config |
| Popup reads global storage | Popup reads active tab's per-tab keys | Phase 4 | SYNC-01/02/03 satisfied |

**Deprecated/outdated after this phase:**
- Global `runState` key: replaced by `tab_state_${tabId}`
- Global `config` key: replaced by `tab_config_${tabId}`
- `StorageSchema.runState` and `StorageSchema.config` type entries

## Open Questions

1. **Should `tab_config_${tabId}` be initialized from global config as fallback?**
   - What we know: Currently one global config; users expect settings to persist
   - What's unclear: On first START for a tab, is there a per-tab config yet?
   - Recommendation: Popup reads `tab_config_${tabId}` with fallback to global `config` key for migration; writes to per-tab key going forward. Drop global `config` key after first write.

2. **Should `chatStatus` be written to storage by content script, or inferred from STATUS messages?**
   - What we know: SYNC-02 requires popup reads chat status on open without waiting for STATUS message
   - Recommendation: Content script writes `tab_chat_${tabId}` whenever it sends a STATUS message. This is the simplest path to SYNC-02.

3. **Migration: what happens to existing users' global config on upgrade?**
   - What we know: Extension is not published yet; no real user migration needed
   - Recommendation: Ignore migration; fresh storage after reload.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.0 |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run src/shared/storage.test.ts src/content/index.test.ts` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TAB-01 | Content script writes `tab_state_${tabId}` on START/STOP | unit | `npx vitest run src/content/index.test.ts` | ✅ (needs new cases) |
| TAB-02 | Content script writes `tab_config_${tabId}` on START | unit | `npx vitest run src/content/index.test.ts` | ✅ (needs new cases) |
| TAB-03 | Two independent tab contexts don't overwrite each other's keys | unit | `npx vitest run src/shared/storage.test.ts` | ✅ (needs new cases) |
| TAB-04 | onRemoved removes `tab_state_*`, `tab_config_*`, `tab_chat_*` keys | unit | `npx vitest run src/background/index.test.ts` | ❌ Wave 0 |
| TAB-05 | `lists` key unchanged, not per-tab | unit | `npx vitest run src/shared/storage.test.ts` | ✅ (existing tests) |
| SYNC-01 | loadFromStorage reads `tab_state_${activeTabId}` | unit | `npx vitest run src/popup/state.test.ts` | ✅ (needs new cases) |
| SYNC-02 | loadFromStorage reads `tab_chat_${activeTabId}` | unit | `npx vitest run src/popup/state.test.ts` | ✅ (needs new cases) |
| SYNC-03 | onChanged updates signals for active tab's keys only | unit | `npx vitest run src/popup/state.test.ts` | ✅ (needs new cases) |

### Sampling Rate
- **Per task commit:** `npx vitest run src/shared/storage.test.ts src/content/index.test.ts src/popup/state.test.ts`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/background/index.test.ts` — covers TAB-04 (onRemoved cleanup) + GET_TAB_ID handler

## Sources

### Primary (HIGH confidence)
- Direct codebase inspection — all findings derived from reading actual source files in `/Users/bfbechlin/Projects/pimbalizador/src/`
- Chrome MV3 docs (training knowledge, HIGH confidence for stable APIs like `chrome.tabs.onRemoved`, `chrome.storage.local.remove`, `sender.tab.id` in `onMessage`)

### Secondary (MEDIUM confidence)
- `chrome.tabs.getCurrent()` returning undefined in content scripts — well-known MV3 constraint documented in Chrome Extensions docs; content scripts are not tab-scoped contexts

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all APIs already in use in the codebase; no new dependencies
- Architecture: HIGH — per-tab key pattern is mechanical; derived directly from reading existing code and identifying what needs to change
- Pitfalls: HIGH — derived from reading actual code and tracing all consumers of `runState`, `config`, and `onChanged`

**Research date:** 2026-03-17
**Valid until:** 2026-06-17 (stable Chrome Extension APIs)
