# Phase 2: Storage + Send Engine - Research

**Researched:** 2026-03-16
**Domain:** chrome.storage.local typed wrappers + content script send loop
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Popup reads `chrome.storage.local` on open — UI initializes from storage
- User edits → popup writes to storage on save
- START: popup sends config + active list inline in message (snapshot from popup memory)
- Content script receives full snapshot — no storage read at start time
- Config locked for session; changes apply only on next START
- `chrome.storage.local` only (not localStorage, not storage.sync)
- `running/stopped` state persisted in storage (STOR-03)
- Popup reads state on open; if 'running' but content script doesn't respond to PING → popup resets to 'stopped' and clears storage state
- `yt-navigate-finish`: stops the loop — no auto-resume; user must click START again
- Debug mode: `chrome.storage.local` key, not build-time flag; activated via `chrome.storage.local.set({ debug: true })` in DevTools; logs each send (message, interval, mode)
- Replaces/extends `__DEBUG__` build flag from Phase 1
- DOM failure: retry 3 times → popup shows "tentando novamente" → after 3 failures stop + report error
- Chat lost (live ended): polling loop waiting for reconnection (same setTimeout chain pattern)
- YouTube slow mode: detect blocked send, pause loop, show "aguardando slow mode" in popup, resume when unblocked

### Claude's Discretion
- Exact retry interval between 3 DOM failure attempts
- Polling interval when waiting for slow mode to lift
- Storage key naming convention
- Exact discriminated union types added to `messages.ts` (START, STOP, STATUS extensions)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| STOR-01 | Message lists persisted in chrome.storage.local | Storage schema + typed wrapper pattern |
| STOR-02 | Timing/mode config persisted in chrome.storage.local | Storage schema + typed wrapper pattern |
| STOR-03 | Running/stopped state persisted in chrome.storage.local | State key in schema; reset-on-ping-fail pattern |
| LOOP-01 | Send loop uses setTimeout chain in content script (never setInterval, never service worker) | Recursive setTimeout pattern; confirmed in existing `pollForChat` model |
| LOOP-02 | Interval applies random variance to base interval | Variance formula: `base * (1 + rand(-variance, +variance))` |
| LOOP-03 | Random mode: uniform probability selection | `Math.random() * messages.length \| 0` |
| LOOP-04 | Weighted mode: probability proportional to weight | Cumulative weight array + binary search or linear scan |
| LOOP-05 | Sequential mode: ordered cycle through list | Index counter mod list length, reset on new START |
| CTRL-01 | User can start via popup | START message with config+list snapshot |
| CTRL-02 | User can stop via popup | STOP message clears loop timer |
</phase_requirements>

---

## Summary

Phase 2 is a pure TypeScript/logic phase — no new external libraries needed. All infrastructure already exists: `chrome.storage.local` for persistence, the discriminated-union message bus in `shared/messages.ts`, and the `setTimeout`-chain pattern established in `pollForChat`. The work is: (1) define a typed storage schema and thin wrapper, (2) extend the message union with `START`/`STOP` and new `STATUS` variants, (3) implement the send loop in `content/index.ts` with selection algorithms and failure recovery.

The most complex pieces are the failure recovery state machine (DOM retry → slow-mode wait → stop) and the debug mode migration from the build-time `__DEBUG__` flag to a runtime storage key. Both are well-scoped and have no external dependencies.

**Primary recommendation:** Define all shared types first (storage schema, message extensions), then implement the loop. This gives both plans clear, non-overlapping boundaries.

---

## Standard Stack

### Core (all already installed)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| chrome.storage.local | browser API | Persist lists, config, run-state | MV3 native; 10 MB quota; async promise API |
| TypeScript | ~5.x | Typed storage wrappers and message unions | Catches shape mismatches at compile time |
| vitest | ^4.1.0 | Unit tests for pure selection/timing logic | Already installed; same Vite config |

No new packages needed for this phase.

---

## Architecture Patterns

### Storage Schema

One top-level key per concern (avoids single-key read/write for the entire state):

```typescript
// Source: chrome.storage.local API + existing project STACK.md pattern
interface StorageSchema {
  lists: MessageList[];       // STOR-01
  config: SendConfig;         // STOR-02
  runState: 'running' | 'stopped';  // STOR-03
  debug: boolean;             // runtime debug toggle
}

interface MessageList {
  id: string;
  name: string;
  messages: MessageItem[];
}

interface MessageItem {
  id: string;
  text: string;
  weight: number;  // default 1; used by weighted mode
}

interface SendConfig {
  msgsPerMin: number;
  variancePct: number;   // e.g. 30 = ±30%
  mode: 'random' | 'weighted' | 'sequential';
  activeListId: string;
}
```

**Storage keys:** Use separate keys (`lists`, `config`, `runState`, `debug`) rather than a single nested object. This avoids reading/writing the full blob on every update.

### Typed Storage Wrapper

```typescript
// src/shared/storage.ts
export async function getStorageKey<K extends keyof StorageSchema>(key: K): Promise<StorageSchema[K] | undefined> {
  const result = await chrome.storage.local.get(key);
  return result[key];
}

export async function setStorageKey<K extends keyof StorageSchema>(key: K, value: StorageSchema[K]): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}
```

### Message Type Extensions

```typescript
// Extend ToContent in src/shared/messages.ts
type StartPayload = {
  config: SendConfig;
  messages: MessageItem[];
  mode: SendConfig['mode'];
};

export type ToContent =
  | { type: 'PING' }
  | { type: 'SEND_TEST'; text: string }
  | { type: 'START'; payload: StartPayload }
  | { type: 'STOP' };

// Extend ToPopup in src/shared/messages.ts
export type ToPopup =
  | { type: 'PONG' }
  | { type: 'STATUS'; status: 'active' | 'not-found' | 'error' | 'retrying' | 'slow-mode-wait'; detail?: string };
```

New status variants map directly to CONTEXT.md failure-handling requirements: `'retrying'` → "tentando novamente", `'slow-mode-wait'` → "aguardando slow mode".

### Send Loop: setTimeout Chain

The `pollForChat` pattern is the template. The loop recalculates delay each tick:

```typescript
// Pattern: recursive setTimeout (not setInterval) — LOOP-01
function scheduleNextSend(state: LoopState): void {
  const delay = calcInterval(state.config.msgsPerMin, state.config.variancePct);
  state.timer = setTimeout(() => runSendCycle(state), delay);
}

function calcInterval(msgsPerMin: number, variancePct: number): number {
  const base = (60 / msgsPerMin) * 1000;  // ms
  const variance = variancePct / 100;
  const factor = 1 + (Math.random() * 2 - 1) * variance;
  return Math.round(base * factor);
}
```

### Selection Algorithms

```typescript
// LOOP-03: uniform random
function selectRandom(msgs: MessageItem[]): MessageItem {
  return msgs[Math.floor(Math.random() * msgs.length)];
}

// LOOP-04: weighted
function selectWeighted(msgs: MessageItem[]): MessageItem {
  const total = msgs.reduce((s, m) => s + m.weight, 0);
  let r = Math.random() * total;
  for (const m of msgs) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return msgs[msgs.length - 1];
}

// LOOP-05: sequential
// sequentialIndex lives in LoopState, incremented mod msgs.length each send
```

### Loop State Machine

States: `idle` → `running` → `retrying` (up to 3) → `slow-mode-wait` → back to `running` or `stopped`.

```
START received
  → runSendCycle()
      → DOM ok? → send → scheduleNextSend()
      → DOM fail? → retryCount++ → if < 3: scheduleRetry(), broadcastStatus('retrying')
                  → if >= 3: stopLoop(), broadcastStatus('error')
      → slow mode detected? → pollForSlowModeEnd(), broadcastStatus('slow-mode-wait')
STOP received → clearTimeout(timer), reset state
yt-navigate-finish → same as STOP
```

### Debug Mode Migration

Remove `__DEBUG__` usage. Read `debug` key from storage at module load (or lazily per-log). Since content scripts run synchronously, fetch debug flag async on first log:

```typescript
let debugEnabled: boolean | null = null;

async function isDebug(): Promise<boolean> {
  if (debugEnabled === null) {
    const val = await getStorageKey('debug');
    debugEnabled = val ?? false;
  }
  return debugEnabled;
}
```

Listen for `chrome.storage.onChanged` to update `debugEnabled` when toggled at runtime.

### Anti-Patterns to Avoid
- **setInterval for the loop:** setInterval drift accumulates; also harder to cancel cleanly. Use recursive setTimeout.
- **Single storage key for everything:** Writing the whole state blob on every config change is wasteful and risks overwriting concurrent writes. Use separate keys.
- **Reading storage in content script on START:** Decided against in CONTEXT.md — popup sends snapshot inline.
- **Relying on `__DEBUG__` build flag for debug toggle:** Phase 2 replaces this with runtime storage key.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Weighted random | Custom probability engine | Linear scan over cumulative weights | Simple, correct, O(n); msgs lists are small |
| Storage serialization | Custom encode/decode | Raw JSON via chrome.storage | Storage serializes JSON natively |
| Loop cancellation | Complex token system | Single `ReturnType<typeof setTimeout>` ref, `clearTimeout` | Already pattern in `pollForChat` |

---

## Common Pitfalls

### Pitfall 1: chrome.storage.onChanged fires for all keys
**What goes wrong:** `onChanged` listener receives changes for every storage key. Without filtering by key name, debug-flag changes trigger config reloads.
**Prevention:** Always check `changes[key]` before acting.

### Pitfall 2: Loop continues after yt-navigate-finish
**What goes wrong:** Timer ref not cleared, next `setTimeout` fires on the new page.
**Prevention:** `cleanup()` in `yt-navigate-finish` listener must call `clearTimeout(loopTimer)` and reset loop state. CONTEXT.md locked this — no auto-resume.

### Pitfall 3: `runState: 'running'` stale after navigation
**What goes wrong:** Storage still shows `running` but content script loop has stopped due to navigation. Popup opens, sees `running`, doesn't PING, assumes loop is active.
**Prevention:** CONTEXT.md mandates PING check on popup open. If PING fails → write `runState: 'stopped'` to storage.

### Pitfall 4: Slow mode detection is DOM-dependent
**What goes wrong:** If YouTube changes the slow-mode indicator element, detection silently fails and messages drop.
**Prevention:** Check for submit button disabled state (primary signal) plus optional error toast selector. Isolate in one function so it's easy to patch.

### Pitfall 5: Sequential index lost between START cycles
**What goes wrong:** Index stored in module-level var is not reset on new START — first message of new session continues from previous position.
**Prevention:** Reset sequentialIndex to 0 on each START handler.

### Pitfall 6: Storage write failure silently swallowed
**What goes wrong:** `chrome.storage.local.set` rejects on quota exceeded; unhandled rejection, data not persisted.
**Prevention:** All `setStorageKey` calls must have `.catch()` or `try/catch`; surface error to popup via STATUS message.

---

## Code Examples

### Interval calculation with variance (LOOP-02)
```typescript
function calcInterval(msgsPerMin: number, variancePct: number): number {
  const base = (60 / msgsPerMin) * 1000;
  const variance = variancePct / 100;
  const factor = 1 + (Math.random() * 2 - 1) * variance;
  return Math.round(base * factor);
}
// e.g. 3 msgs/min ±30%: base=20000ms, range=[14000,26000]
```

### Weighted selection (LOOP-04)
```typescript
function selectWeighted(msgs: MessageItem[]): MessageItem {
  const total = msgs.reduce((s, m) => s + m.weight, 0);
  let r = Math.random() * total;
  for (const m of msgs) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return msgs[msgs.length - 1]; // float rounding fallback
}
```

### Storage typed wrapper
```typescript
// One-line read/write with type safety
const config = await getStorageKey('config');
await setStorageKey('runState', 'running');
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `__DEBUG__` build-time flag | `debug` key in `chrome.storage.local` | Phase 2 | Toggle without recompile; works in production builds |

---

## Open Questions

1. **Slow mode detection selector**
   - What we know: YouTube shows some UI element when slow mode blocks a send
   - What's unclear: current DOM selector for that element (YouTube can change it)
   - Recommendation: Implement with send button `disabled` attribute as primary signal; add a comment marking the selector as fragile

2. **Debug flag async init race**
   - What we know: content script logs before async storage read resolves
   - What's unclear: acceptable to miss very early debug logs
   - Recommendation: Accept the race; early logs (module init) are low-value for debugging loop behavior

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest ^4.1.0 |
| Config file | `vitest.config.ts` (root) |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| STOR-01 | Lists round-trip through storage wrapper | unit | `npm test -- src/shared/storage.test.ts` | ❌ Wave 0 |
| STOR-02 | Config round-trip through storage wrapper | unit | `npm test -- src/shared/storage.test.ts` | ❌ Wave 0 |
| STOR-03 | runState written/read correctly | unit | `npm test -- src/shared/storage.test.ts` | ❌ Wave 0 |
| LOOP-01 | Loop uses setTimeout not setInterval | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |
| LOOP-02 | calcInterval respects variancePct bounds | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |
| LOOP-03 | selectRandom uniform distribution (chi-square) | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |
| LOOP-04 | selectWeighted proportional distribution | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |
| LOOP-05 | selectSequential cycles in order | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |
| CTRL-01 | START handler starts loop timer | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |
| CTRL-02 | STOP handler clears loop timer | unit | `npm test -- src/content/loop.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/shared/storage.test.ts` — covers STOR-01, STOR-02, STOR-03; needs `chrome.storage` mock (use `vi.stubGlobal`)
- [ ] `src/content/loop.test.ts` — covers LOOP-01 through LOOP-05, CTRL-01, CTRL-02; uses `vi.useFakeTimers()`
- [ ] `src/shared/types.ts` — StorageSchema, MessageList, MessageItem, SendConfig interfaces (prerequisite for test imports)

**chrome.storage mock note:** JSDOM does not include `chrome.*`. Tests must stub it:
```typescript
vi.stubGlobal('chrome', {
  storage: { local: { get: vi.fn(), set: vi.fn(), onChanged: { addListener: vi.fn() } } }
});
```

---

## Sources

### Primary (HIGH confidence)
- Existing codebase: `src/shared/messages.ts`, `src/shared/messaging.ts`, `src/content/index.ts` — direct inspection
- `.planning/research/STACK.md` — chrome.storage quota and MV3 constraints
- `.planning/research/PITFALLS.md` — slow mode, storage quota, SPA navigation pitfalls
- `.planning/phases/02-storage-send-engine/02-CONTEXT.md` — locked decisions

### Secondary (MEDIUM confidence)
- Chrome Extensions docs (from training data, Aug 2025): chrome.storage.local 10 MB quota, async promise API, `onChanged` listener API shape

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new dependencies; all patterns derived from existing codebase
- Architecture: HIGH — directly extends established patterns (pollForChat, discriminated unions, messaging)
- Pitfalls: HIGH — most derived from existing PITFALLS.md + CONTEXT.md explicit decisions; slow-mode selector is MEDIUM

**Research date:** 2026-03-16
**Valid until:** 2026-04-16 (stable MV3 APIs; YouTube DOM selector is perennial risk)
