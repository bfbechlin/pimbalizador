# Phase 3: Popup UI + Controls - Research

**Researched:** 2026-03-16
**Domain:** Preact + Signals popup UI, chrome.commands API, file import/export in MV3
**Confidence:** HIGH

## Summary

Phase 3 replaces the minimal placeholder popup with a full management UI covering list CRUD, config editing, run control, and status display. The stack is already decided: Preact + @preact/signals + Tailwind v4. All storage is wired (storage.ts, types.ts) and all messaging plumbing exists (messages.ts, messaging.ts). The loop engine is live in the content script.

The popup needs multi-view navigation (Lists, Config, Control), reactive state driven by @preact/signals module-level signals reading from chrome.storage.local, and bidirectional messaging with the content script for live status and run control. Two non-trivial integrations: `chrome.commands` for keyboard shortcut start/stop, and `<input type="file">` + `URL.createObjectURL` / `Blob` for JSON import/export.

**Primary recommendation:** Model all popup state as module-level signals; use `effect()` to sync chrome.storage writes; keep view routing as a single `activeView` signal; no router library needed.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| LIST-01 | User can create a named list | Signal-driven list array; setStorageKey('lists') on mutation |
| LIST-02 | User can rename a list | Inline edit pattern; same storage mutation path |
| LIST-03 | User can delete a list | Filter from lists signal; guard: can't delete if only list |
| LIST-04 | User can add message to a list | Append MessageItem with crypto.randomUUID() id |
| LIST-05 | User can edit existing message | Map over messages array; update text/weight in place |
| LIST-06 | User can remove message | Filter from messages array |
| LIST-07 | User can reorder messages (up/down) | Swap adjacent indices; no drag-and-drop (out of scope) |
| LIST-08 | User can export list as JSON | Blob + URL.createObjectURL + anchor click download |
| LIST-09 | User can import list from JSON file | `<input type="file" accept=".json">` + FileReader |
| CONF-01 | User can set msgs/min | Number input bound to config signal |
| CONF-02 | User can set variance % | Number input bound to config signal |
| CONF-03 | User can select send mode | Radio or select bound to config.mode signal |
| CONF-04 | Per-message weights in weighted mode | Show weight input per MessageItem when mode=weighted |
| CONF-05 | User can select active list | Select/dropdown bound to config.activeListId signal |
| CTRL-03 | Popup shows running/stopped status | runState signal read from storage; badge color reflects it |
| CTRL-04 | Popup shows chat connection status | STATUS messages from content script update chatStatus signal |
| CTRL-05 | Popup shows next message preview | computed() from activeList + config + seqIndex in storage |
| CTRL-06 | Popup warns when rate exceeds safe threshold | computed() from config.msgsPerMin; warn above threshold |
| CTRL-07 | Start/stop via keyboard shortcut (chrome.commands) | Declare in manifest; listener in background/index.ts forwards to content |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| preact | ^10.29.0 | UI rendering | Already in project |
| @preact/signals | ^2.8.2 | Reactive state | Already in project; replaces useState everywhere |
| tailwindcss | ^4.2.1 | Styling | Already in project; v4 — no config file, `@import "tailwindcss"` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @types/chrome | ^0.1.37 | Type safety for chrome.* APIs | Already in project |
| vitest | ^4.1.0 + jsdom | Unit tests | All pure logic (list mutation, config validation) |

### No New Dependencies
All required libraries are already installed. Do NOT add router, form library, icon library, or animation library.

**Installation:** None needed.

## Architecture Patterns

### Recommended Project Structure
```
src/popup/
├── App.tsx              # View router (activeView signal)
├── main.tsx             # render() entrypoint (existing)
├── state.ts             # All module-level signals + storage sync
├── views/
│   ├── ControlView.tsx  # CTRL-03, CTRL-04, CTRL-05, CTRL-06
│   ├── ListsView.tsx    # LIST-01 through LIST-09
│   └── ConfigView.tsx   # CONF-01 through CONF-05
└── components/
    ├── MessageRow.tsx   # Single message item (edit/delete/reorder/weight)
    └── ListSelector.tsx # Named list tabs/selector
```

### Pattern 1: Module-Level Signals as Global Store
**What:** Signals declared at module scope in `state.ts` are importable anywhere without prop drilling.
**When to use:** All cross-view state (lists, config, runState, chatStatus).

```typescript
// src/popup/state.ts
import { signal, computed, effect } from '@preact/signals';
import { getStorageKey, setStorageKey } from '../shared/storage';
import type { MessageList, SendConfig } from '../shared/types';

export const lists = signal<MessageList[]>([]);
export const config = signal<SendConfig>({
  msgsPerMin: 2,
  variancePct: 20,
  mode: 'random',
  activeListId: '',
});
export const runState = signal<'running' | 'stopped'>('stopped');
export const chatStatus = signal<'active' | 'not-found' | 'error' | 'unknown'>('unknown');

export async function loadFromStorage() {
  const [l, c, r] = await Promise.all([
    getStorageKey('lists'),
    getStorageKey('config'),
    getStorageKey('runState'),
  ]);
  if (l) lists.value = l;
  if (c) config.value = c;
  if (r) runState.value = r;
}

effect(() => { setStorageKey('lists', lists.value).catch(() => {}); });
effect(() => { setStorageKey('config', config.value).catch(() => {}); });
```

### Pattern 2: View Routing via Signal
**What:** `activeView` signal switches rendered component — no router library.

```typescript
// App.tsx
import { signal } from '@preact/signals';
import { ControlView } from './views/ControlView';
import { ListsView } from './views/ListsView';
import { ConfigView } from './views/ConfigView';

const activeView = signal<'control' | 'lists' | 'config'>('control');

export function App() {
  return (
    <div class="w-80 font-sans text-sm">
      <nav class="flex border-b">
        <button onClick={() => activeView.value = 'control'}>Control</button>
        <button onClick={() => activeView.value = 'lists'}>Lists</button>
        <button onClick={() => activeView.value = 'config'}>Config</button>
      </nav>
      {activeView.value === 'control' && <ControlView />}
      {activeView.value === 'lists' && <ListsView />}
      {activeView.value === 'config' && <ConfigView />}
    </div>
  );
}
```

### Pattern 3: Immutable Signal Mutations
**What:** Never mutate `.value` in-place — always replace with new array/object.

```typescript
// Adding a message to a list
import { batch } from '@preact/signals';
import { lists } from '../state';
import type { MessageItem } from '../../shared/types';

function addMessage(listId: string, text: string) {
  const newItem: MessageItem = { id: crypto.randomUUID(), text, weight: 1 };
  lists.value = lists.value.map(l =>
    l.id === listId ? { ...l, messages: [...l.messages, newItem] } : l
  );
}

// Reorder (up/down)
function moveMessage(listId: string, msgId: string, direction: 'up' | 'down') {
  lists.value = lists.value.map(l => {
    if (l.id !== listId) return l;
    const msgs = [...l.messages];
    const i = msgs.findIndex(m => m.id === msgId);
    const j = direction === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= msgs.length) return l;
    [msgs[i], msgs[j]] = [msgs[j], msgs[i]];
    return { ...l, messages: msgs };
  });
}
```

### Pattern 4: JSON Export via Blob Download
**What:** Create a Blob, get an object URL, click a hidden anchor.

```typescript
function exportList(list: MessageList) {
  const json = JSON.stringify(list, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${list.name}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
```

### Pattern 5: JSON Import via File Input
**What:** Hidden `<input type="file">` triggered by button click; FileReader reads content.

```typescript
function importList() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target!.result as string) as MessageList;
        // Validate shape before accepting
        if (!parsed.name || !Array.isArray(parsed.messages)) return;
        const newList: MessageList = {
          id: crypto.randomUUID(),
          name: parsed.name,
          messages: parsed.messages.map(m => ({
            id: crypto.randomUUID(),
            text: String(m.text ?? ''),
            weight: Number(m.weight ?? 1),
          })),
        };
        lists.value = [...lists.value, newList];
      } catch {
        // silently ignore invalid JSON
      }
    };
    reader.readAsText(file);
  };
  input.click();
}
```

### Pattern 6: chrome.commands for Start/Stop
**What:** Declare command in manifest; background service worker listens and forwards START/STOP to content.

manifest.json addition:
```json
"commands": {
  "toggle-sending": {
    "suggested_key": { "default": "Ctrl+Shift+Y" },
    "description": "Toggle automated sending"
  }
}
```

background/index.ts addition:
```typescript
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-sending') return;
  const state = await new Promise<string>((res) => {
    chrome.storage.local.get('runState', (r) => res(r.runState ?? 'stopped'));
  });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  if (state === 'running') {
    chrome.tabs.sendMessage(tab.id, { type: 'STOP' }).catch(() => {});
  } else {
    // Need to read config + active list to send START
    chrome.storage.local.get(['config', 'lists'], (r) => {
      const config = r.config;
      const lists: MessageList[] = r.lists ?? [];
      const activeList = lists.find(l => l.id === config?.activeListId);
      if (!activeList || !config) return;
      chrome.tabs.sendMessage(tab.id!, {
        type: 'START',
        payload: { config, messages: activeList.messages, mode: config.mode },
      }).catch(() => {});
    });
  }
});
```

**MV3 constraint:** `chrome.commands.onCommand` fires in the service worker, NOT in the popup. The popup is not always open. Background must forward the command.

### Pattern 7: Live Status via onStatusMessage
**What:** Popup subscribes to STATUS messages from content on mount via `onStatusMessage`.

```typescript
// in state.ts or ControlView.tsx
import { onStatusMessage } from '../shared/messaging';
onStatusMessage((msg) => {
  chatStatus.value = msg.status;
});
```

**Popup lifecycle caveat:** `onStatusMessage` attaches `chrome.runtime.onMessage.addListener` at module load time — this is fine since all listeners persist for the popup's lifetime.

### Pattern 8: CTRL-05 Next Message Preview
**What:** `computed()` to derive the next message that would be sent without running the loop.

```typescript
// state.ts
export const activeList = computed(() =>
  lists.value.find(l => l.id === config.value.activeListId) ?? null
);

export const nextMessagePreview = computed<string | null>(() => {
  const list = activeList.value;
  if (!list || list.messages.length === 0) return null;
  // For random/weighted: show a representative message; for sequential: show messages[0]
  // This is preview only — actual selection happens in loop.ts
  return list.messages[0]?.text ?? null;
});
```

### Pattern 9: CTRL-06 Rate Warning Threshold
**What:** `computed()` checking if msgsPerMin exceeds a safe threshold.

```typescript
const SAFE_MSGS_PER_MIN = 6; // ~1 per 10s; YouTube's practical limit before shadow-ban risk

export const rateWarning = computed(() =>
  config.value.msgsPerMin > SAFE_MSGS_PER_MIN
);
```

The threshold value of 6 is informed judgment (no official YouTube API rate docs exist for chat). Mark as requiring runtime validation.

### Anti-Patterns to Avoid
- **Mutating signal value in-place:** `lists.value.push(x)` — signals don't detect array mutations; always replace with new array.
- **Calling effect() inside components:** effects inside components never clean up on unmount — use `useSignalEffect` inside components or keep effects at module scope.
- **Writing to storage on every render:** use `effect()` at module scope once, not in component render paths.
- **Duplicate `chrome.runtime.onMessage` listeners:** calling `onStatusMessage` multiple times in re-renders adds stacked listeners — call once at module load in state.ts.
- **chrome.commands listener in popup:** popup is not always open; commands MUST be handled in background service worker.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Reactive state sync | Custom PubSub/EventEmitter | @preact/signals (already installed) | Signals already handle subscription + batching |
| UUID generation | Custom random ID | `crypto.randomUUID()` | Built into browser/extension runtime, no collision risk |
| File download | iframe hack | Blob + URL.createObjectURL + anchor click | Clean, no CSP issues in extension popup |
| View routing | React Router, hash routing | Single `activeView` signal | Popup is a single page with 3 tabs; full router is overkill |
| Storage change listener in popup | Custom polling | `chrome.storage.onChanged` | Built-in, fires reliably for all writers |

## Common Pitfalls

### Pitfall 1: Storage Write Storms from Effects
**What goes wrong:** Module-level `effect(() => setStorageKey(...))` fires immediately on load with initial signal value, overwriting storage before `loadFromStorage()` resolves.
**Why it happens:** `effect()` runs eagerly on creation.
**How to avoid:** Initialize signals to a sentinel/null and skip storage writes when value is null, or use a `loaded` flag before effects write.
**Warning signs:** Storage resets to defaults on every popup open.

### Pitfall 2: popup Width Too Narrow
**What goes wrong:** Default popup width (320px/w-80 suggested) clips list management UI.
**Why it happens:** Chrome popup default is 800px max but no minimum enforced; content dictates width.
**How to avoid:** Set explicit `min-w-[360px]` on root div; test with representative list names.

### Pitfall 3: File Import in MV3 — No `fileSystem` Permission Needed
**What goes wrong:** Developers add `"fileSystem"` to manifest permissions.
**Why it happens:** Old MV2 pattern; file input (`<input type="file">`) doesn't require any special Chrome permission.
**How to avoid:** Use standard HTML file input. No manifest change needed for import.

### Pitfall 4: chrome.commands Shortcut Not Firing
**What goes wrong:** `onCommand` listener is in popup, not background; shortcut never fires when popup is closed.
**Why it happens:** Popup is destroyed when dismissed; only background service worker persists.
**How to avoid:** Register `chrome.commands.onCommand.addListener` exclusively in background/index.ts.

### Pitfall 5: Effect Cleanup on Popup Close
**What goes wrong:** Stacked `chrome.runtime.onMessage.addListener` calls accumulate if popup is opened/closed repeatedly within same browser session — Chrome does NOT persist popup JS between opens, so this is not an actual issue per popup session. But calling `onStatusMessage` multiple times within one popup session (e.g., in a component that re-renders) will stack listeners.
**How to avoid:** Call `onStatusMessage` once at module scope in state.ts, never inside components.

### Pitfall 6: Weighted Mode UI Confusion
**What goes wrong:** Weight inputs are shown for all modes, confusing users.
**Why it happens:** CONF-04 specifies weight input only when mode=weighted.
**How to avoid:** `computed(() => config.value.mode === 'weighted')` gates MessageRow weight input display.

### Pitfall 7: Active List Deletion
**What goes wrong:** Deleting the active list leaves `config.activeListId` pointing to a non-existent list — loop sends nothing.
**How to avoid:** When deleting the active list, update `config.value.activeListId` to another list's id (or empty string if no lists remain).

### Pitfall 8: Tailwind v4 Purge
**What goes wrong:** Dynamically constructed class strings (e.g., `bg-${color}-500`) are not detected by Tailwind v4's content scanner.
**Why it happens:** v4 scans source for complete class names.
**How to avoid:** Use complete class names in source; use conditional expressions: `isRunning ? 'bg-green-500' : 'bg-gray-400'`.

## Code Examples

### Loading Storage on Popup Mount
```typescript
// App.tsx
import { useEffect } from 'preact/hooks';
import { loadFromStorage } from './state';

export function App() {
  useEffect(() => {
    loadFromStorage();
  }, []);
  // ...
}
```

### Storage Change Listener for Cross-Tab Sync (optional but useful for CTRL-03)
```typescript
// state.ts
chrome.storage.onChanged.addListener((changes) => {
  if ('runState' in changes) runState.value = changes['runState'].newValue;
  if ('lists' in changes) lists.value = changes['lists'].newValue ?? [];
  if ('config' in changes) config.value = changes['config'].newValue;
});
```

### Popup Width in index.html
```html
<!-- popup/index.html — set body min-width so popup doesn't collapse -->
<body class="min-w-[360px]">
```

### Manifest Commands Addition
```json
"commands": {
  "toggle-sending": {
    "suggested_key": { "default": "Ctrl+Shift+Y", "mac": "Command+Shift+Y" },
    "description": "Start or stop automated sending"
  }
}
```

### CTRL-05 Preview: Deterministic for Sequential, Indicative for Random
The loop's actual next-message selection lives in loop.ts (content script). The popup cannot query loop internal state. Acceptable UX: show "next in sequence" for sequential mode (requires persisting seqIndex to storage, which is NOT currently stored), or show a random sample for random/weighted modes. Simplest viable approach: show `list.messages[seqIndex % list.messages.length]` where `seqIndex` comes from storage (add to StorageSchema if CTRL-05 demands accuracy) — or just indicate which list is active with message count.

**Decision needed:** Does CTRL-05 require accurate sequential preview (requires persisting seqIndex) or is "next from active list" sufficient?

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| useState + props drilling | @preact/signals module-level | signals stable since 2022 | No prop drilling; auto-subscription |
| chrome.storage.sync | chrome.storage.local | Project decision (REQUIREMENTS.md) | No 8KB/item limit; lists can grow |
| Drag-and-drop reorder | Up/Down buttons | Project decision (out of scope) | Simpler implementation |
| fileSystem API permission | `<input type="file">` HTML | MV3 standard | No permission required |

## Open Questions

1. **CTRL-05 preview accuracy for sequential mode**
   - What we know: `seqIndex` lives in loop.ts module state (not persisted)
   - What's unclear: does "preview" mean the ACTUAL next message (requires storage persist of seqIndex) or just "some message from active list"?
   - Recommendation: Store seqIndex in chrome.storage.local (extend StorageSchema); loop.ts writes it on each send; popup reads it for preview. If not worth the complexity, show `messages[0]` as a hint.

2. **Rate warning threshold (CTRL-06)**
   - What we know: No official YouTube documented threshold
   - What's unclear: actual safe msgs/min without shadow-ban
   - Recommendation: Default warning at >6 msgs/min; make this a named constant so it can be adjusted.

3. **CTRL-07 shortcut conflicts**
   - What we know: Ctrl+Shift+Y is an available default suggestion
   - What's unclear: whether Ctrl+Shift+Y conflicts with common extensions in the target audience
   - Recommendation: Set suggested_key but allow Chrome's extension shortcuts UI to reassign; document in popup.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest ^4.1.0 + jsdom |
| Config file | vitest.config.ts (root) |
| Quick run command | `npx vitest run src/popup` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LIST-01 | createList adds entry to lists signal | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-02 | renameList updates list name | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-03 | deleteList removes entry; updates activeListId if active | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-04 | addMessage appends MessageItem with uuid | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-05 | editMessage updates text and weight | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-06 | removeMessage filters message out | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-07 | moveMessage swaps adjacent; no-op at bounds | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-08 | exportList produces valid JSON blob | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| LIST-09 | importList parses and sanitizes JSON | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| CONF-01..05 | setConfig updates config signal | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| CTRL-06 | rateWarning computed true above threshold | unit | `npx vitest run src/popup/state.test.ts` | ❌ Wave 0 |
| CTRL-03,04,05,07 | UI rendering / chrome.commands | manual | Open popup on YouTube Live | manual-only |

**Manual-only justification (CTRL-03, CTRL-04, CTRL-07):** These require a live YouTube tab, actual content script injection, and keyboard event dispatch — not reproducible in jsdom. Verified during UAT phase.

### Sampling Rate
- **Per task commit:** `npx vitest run src/popup`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/popup/state.test.ts` — covers LIST-01 through LIST-09, CONF-01..05, CTRL-06
- [ ] vitest.config.ts `include` already covers `src/**/*.test.ts` — no config change needed
- [ ] `crypto.randomUUID` must be mocked in jsdom: `vi.stubGlobal('crypto', { randomUUID: () => 'test-id' })`

## Sources

### Primary (HIGH confidence)
- Preact Signals Guide (https://preactjs.com/guide/v10/signals/) — signal, computed, effect, batch, useSignalEffect APIs
- chrome.commands API (https://developer.chrome.com/docs/extensions/reference/api/commands) — manifest format, onCommand listener, MV3 notes
- Existing codebase: src/shared/types.ts, storage.ts, messages.ts, messaging.ts, content/loop.ts — definitive source for what is already wired

### Secondary (MEDIUM confidence)
- WebSearch: file import/export in MV3 popup — confirmed standard `<input type="file">` requires no manifest permission
- WebSearch: chrome.commands MV3 — confirmed listener must be in service worker

### Tertiary (LOW confidence)
- Rate warning threshold 6 msgs/min — informed estimate; no official YouTube documentation

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in project; APIs verified against official docs
- Architecture: HIGH — patterns derived from existing codebase conventions + official Preact docs
- Pitfalls: HIGH — storage write storm, file input permission, commands in background are all verified
- Rate threshold: LOW — no official source; requires runtime validation

**Research date:** 2026-03-16
**Valid until:** 2026-04-16 (stable stack)
