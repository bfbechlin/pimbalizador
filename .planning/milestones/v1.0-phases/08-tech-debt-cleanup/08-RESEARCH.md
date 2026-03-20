# Phase 8: Tech Debt Cleanup - Research

**Researched:** 2026-03-18
**Domain:** Test coverage gaps, storage wiring, UI conditional rendering, dead code removal
**Confidence:** HIGH

## Summary

Phase 8 closes four concrete gaps identified by the v1.0 audit. All gaps are small, surgical fixes with no new architecture needed. The codebase is well understood from prior phases — research here is primarily code archaeology to confirm exact fix points before planning.

Two items are test-only additions to `loop.test.ts` (slow mode path + sequential seqIndex reset at loop level). One item is a storage write missing from `AdminView.tsx` — the debug signal updates local state only; it must also call `setStorageKey('debug', value)` so `content/index.ts` receives the change via `chrome.storage.onChanged`. One item is a JSX guard in `ControlView.tsx` — the info box wrapping the "Próxima:" preview is gated `{running && ...}` but CTRL-05 requires preview always visible. The fourth item is deleting `StatusAvatar.tsx`, which is exported but imported nowhere.

**Primary recommendation:** One plan, four tasks in this order: (1) add loop tests, (2) fix debug storage write, (3) remove running-gate from preview, (4) delete StatusAvatar.tsx.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| LOOP-02 | Intervalo entre envios aplica variância aleatória | Slow mode path (`pollForSlowModeEnd`) and sequential `seqIndex` reset in `startLoop` are untested; `calcInterval` already has variance tests but slow mode polling loop is not tested end-to-end |
| LOOP-05 | Modo sequencial envia mensagens na ordem da lista, em loop | `selectSequential` unit-tested; the integration behavior (seqIndex resets to 0 on `startLoop`, advances correctly across sends) has no loop-level test |
| CTRL-05 | Popup exibe preview da próxima mensagem a ser enviada | `nextMessagePreview` computed always returns a value when a list is active; the JSX gate `{running && (...)}` in ControlView hides it when stopped — remove the gate, show preview unconditionally |
</phase_requirements>

## Standard Stack

### Core (no changes)
| Library | Version | Purpose |
|---------|---------|---------|
| vitest | 4.1.0 | test runner (jsdom env, fake timers) |
| @preact/signals | — | reactive state in popup |
| chrome.storage.local | MV3 API | persisted key-value store |

No new dependencies needed for this phase.

## Architecture Patterns

### Test Pattern: Fake Timers + vi.advanceTimersByTimeAsync
The existing `loop.test.ts` pattern is the template for new tests:
- `beforeEach(() => vi.useFakeTimers())`
- `afterEach(() => { stopLoop(); vi.useRealTimers(); vi.restoreAllMocks(); })`
- `vi.advanceTimersByTimeAsync(N)` to drive setTimeout chains
- `isSlowMode` is injected via `LoopCallbacks` — mock it with `vi.fn().mockReturnValue(true/false)` to control slow mode

### Pattern: Storage Write on Toggle (debug key)
`StorageSchema` already has `debug: boolean`. `setStorageKey('debug', value)` exists in `storage.ts`. Pattern used elsewhere: `setStorageKey('lists', ...)` called from `state.ts`. For AdminView, call it inside the `onClick` handler alongside the signal update. Content script already has the listener:
```ts
// src/content/index.ts lines 32-36
chrome.storage.onChanged.addListener((changes) => {
  if ('debug' in changes) {
    debugEnabled = changes['debug'].newValue ?? false;
  }
});
```
So writing to storage is the only missing piece.

### Pattern: Conditional JSX Gate Removal
In `ControlView.tsx` line 273: `{running && (<div ...> ... Próxima: ... </div>)}`. To fix CTRL-05, remove the `running &&` guard. The preview content (`preview` signal) already works when stopped — `nextMessagePreview` computed is `nextMessageText.value ?? activeList.value?.messages[0]?.text ?? null`. When stopped, `nextMessageText` is null (cleared by effect at state.ts:140-144) but `activeList.value?.messages[0]?.text` provides the first message as fallback. The info box should render when `activeLists.value.length > 0` (not tied to running state).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead |
|---------|-------------|-------------|
| Writing debug flag to storage | Custom fetch/save | `setStorageKey('debug', value)` from `storage.ts` |
| Slow mode test timing | Real timers | `vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync` |

## Common Pitfalls

### Pitfall 1: AdminView is a function component — async storage write
**What goes wrong:** `onClick` in AdminView is sync; `setStorageKey` returns a Promise.
**How to avoid:** Make the handler `async` (or chain `.catch(() => {})`). Pattern: `async function handleDebugToggle() { debugEnabled.value = !debugEnabled.value; await setStorageKey('debug', debugEnabled.value); }`. Note: `debugEnabled` is a local signal scoped to `AdminView` — this is fine; the signal drives UI, storage drives content script.

### Pitfall 2: Preview box layout break when ungated
**What goes wrong:** Showing the preview box when stopped may show empty/stale content if `preview` is null.
**How to avoid:** Gate on `activeLists.value.length > 0 && preview !== null` instead of `running`. The countdown and "em Xs" parts should remain gated on `running` (since `nextSendAt` is always null when stopped). Structure: show the outer box when list active, show countdown section only when running.

### Pitfall 3: slow mode test — isSlowMode called on anchor
**What goes wrong:** `pollForSlowModeEnd` receives the anchor Element from `runSendCycle`. The test must ensure `getAnchor` returns a valid anchor first (so runSendCycle gets past the null check), then `isSlowMode` returns true.
**How to avoid:** Mock sequence: `getAnchor` returns anchor, `isSlowMode` returns true initially, then false after polling interval. Use `vi.fn().mockReturnValueOnce(true).mockReturnValue(false)` with `advanceTimersByTimeAsync(POLL_SLOW_MODE_MS)` = 3000ms.

### Pitfall 4: seqIndex reset test — must restart loop
**What goes wrong:** Testing seqIndex reset requires calling `startLoop` twice to prove state is clean.
**How to avoid:** Call startLoop, send one message advancing seqIndex, then call startLoop again, confirm sends restart from index 0 (first message in list).

## Code Examples

### Slow mode loop test skeleton
```ts
// Source: loop.test.ts existing pattern + loop.ts pollForSlowModeEnd
it('enters slow mode wait then resumes when slow mode ends', async () => {
  const anchor = document.createElement('div');
  const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
  const send = vi.fn().mockReturnValue(true);
  const onStatus = vi.fn();
  const isSlowMode = vi.fn()
    .mockReturnValueOnce(true)
    .mockReturnValue(false);

  startLoop({ config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 }, messages: [makeMsg('a')], mode: 'random' }, {
    getAnchor, send, onStatus, isSlowMode,
  });

  await vi.advanceTimersByTimeAsync(1000); // first send cycle fires
  expect(send).not.toHaveBeenCalled();
  expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ status: 'slow-mode-wait' }));

  await vi.advanceTimersByTimeAsync(3000); // POLL_SLOW_MODE_MS
  expect(send).toHaveBeenCalledTimes(1);
});
```

### Sequential seqIndex reset test skeleton
```ts
// Source: loop.test.ts existing pattern + loop.ts startLoop (seqIndex: 0)
it('resets seqIndex to 0 on startLoop restart', async () => {
  const msgs = [makeMsg('a'), makeMsg('b'), makeMsg('c')];
  const anchor = document.createElement('div');
  const getAnchor = vi.fn().mockReturnValue({ anchor, doc: document });
  const send = vi.fn().mockReturnValue(true);
  const onStatus = vi.fn();
  const isSlowMode = vi.fn().mockReturnValue(false);

  const cb = { getAnchor, send, onStatus, isSlowMode };
  startLoop({ config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 }, messages: msgs, mode: 'sequential' }, cb);
  await vi.advanceTimersByTimeAsync(1000); // sends msgs[0]
  await vi.advanceTimersByTimeAsync(1000); // sends msgs[1]

  stopLoop();
  send.mockClear();

  startLoop({ config: { ...baseConfig, msgsPerMin: 60, variancePct: 0 }, messages: msgs, mode: 'sequential' }, cb);
  await vi.advanceTimersByTimeAsync(1000); // should send msgs[0] again
  expect(send.mock.calls[0][0].id).toBe('a');
});
```

### Debug storage write fix
```ts
// src/popup/views/AdminView.tsx — onClick replacement
onClick={async () => {
  const next = !debugEnabled.value;
  debugEnabled.value = next;
  await setStorageKey('debug', next);
}}
```

### Preview ungating in ControlView.tsx
```tsx
// Replace: {running && (<div class="bg-gray-100 ..."> ... </div>)}
// With: show box when preview exists, countdown only when running
{preview !== null && activeLists.value.length > 0 && (
  <div class="bg-gray-100 rounded p-3 flex flex-col gap-1 text-xs text-gray-500">
    <div>
      <span>Próxima: </span>
      <span class="text-gray-700 font-medium truncate">{preview ?? '—'}</span>
      {running && countdown !== null && (
        <span> · em {countdown}s</span>
      )}
    </div>
  </div>
)}
```
Note: The "Lista/msgs/min/modo" line inside the current info box is running-state metadata — it can stay gated on `running` or be removed from this block (it duplicates what the config fields show).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 4.1.0 |
| Config file | vitest.config.ts |
| Quick run command | `npx vitest run src/content/loop.test.ts` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LOOP-02 | slow mode path: onStatus slow-mode-wait, send blocked, resumes after poll | unit | `npx vitest run src/content/loop.test.ts` | ❌ Wave 0 — add to loop.test.ts |
| LOOP-05 | seqIndex resets to 0 on startLoop restart | unit | `npx vitest run src/content/loop.test.ts` | ❌ Wave 0 — add to loop.test.ts |
| CTRL-05 | preview visible when stopped + list active | manual-only | open popup, stop bot, confirm preview shows | N/A — JSX change; no test harness for popup render |

### Sampling Rate
- **Per task commit:** `npx vitest run src/content/loop.test.ts`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] Two new test cases in `src/content/loop.test.ts` — slow mode path (LOOP-02) and seqIndex reset (LOOP-05)

## Sources

### Primary (HIGH confidence)
- Direct read of `src/content/loop.ts` — full implementation confirmed
- Direct read of `src/content/loop.test.ts` — 13 passing tests, gaps confirmed absent
- Direct read of `src/popup/views/AdminView.tsx` — `onClick` only updates signal, no storage write
- Direct read of `src/popup/views/ControlView.tsx` — line 273: `{running && (...)` gate confirmed
- Direct read of `src/popup/state.ts` — `nextMessagePreview` computed confirmed; `nextMessageText` cleared on stop (lines 140-144)
- Direct read of `src/shared/types.ts` — `StorageSchema.debug: boolean` present
- Direct read of `src/shared/storage.ts` — `setStorageKey` available
- Direct read of `src/content/index.ts` — `chrome.storage.onChanged` listener for `debug` key confirmed (lines 32-36)
- Grep of all src files — StatusAvatar only defined in StatusAvatar.tsx, never imported
- `npx vitest run src/content/loop.test.ts` — 13 passed, confirmed current state
- `.planning/v1.0-MILESTONE-AUDIT.md` — audit findings confirmed verbatim

## Metadata

**Confidence breakdown:**
- Test gaps: HIGH — confirmed by reading test file and running suite
- Debug storage fix: HIGH — code path fully traced (AdminView → storage.ts → content/index.ts)
- Preview gate removal: HIGH — JSX guard location and nextMessagePreview behavior confirmed
- StatusAvatar dead code: HIGH — grep found zero imports

**Research date:** 2026-03-18
**Valid until:** 2026-04-18 (stable codebase, no fast-moving deps)
