# Phase 10: Analytics Events + AdminView - Research

**Researched:** 2026-03-20
**Domain:** GA4 Measurement Protocol event wiring in Chrome MV3 extension
**Confidence:** HIGH

## Summary

Phase 9 delivered all the plumbing: `sendEvent`/`buildPayload` in `analytics.ts`, `GA_CONFIG` in `ga-config.ts`, `ga_client_id` eager init in background, `tabSessionKey` storage helper, `ANALYTICS_EVENT` typed message in `ToBackground`, and `host_permissions` for google-analytics.com. Phase 10 has a simple job: connect event-trigger points in existing code to the already-built pipe.

The architecture is already decided: content script never calls GA4 directly. It sends `{ type: 'ANALYTICS_EVENT', eventName, params }` to background via `chrome.runtime.sendMessage`. Background holds `ga_client_id` and `session_id` and calls `sendEvent`. No new modules needed — only wiring code in `content/index.ts`, `content/loop.ts`, and `background/index.ts`.

AdminView credential UI is explicitly out of scope per user clarification. All four events will be validated via GA4 DebugView.

**Primary recommendation:** Wire four event call sites; add ANALYTICS_EVENT handler in background; no new files required.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ANLX-06 | `pimb_session_start` fires on START with `msgs_per_min`, `variance_pct`, `mode`, `active_list_name` | START handler in content/index.ts line 112; params available from `payload.config` and list name must be resolved by background (it holds list data) or passed from content |
| ANLX-07 | `pimb_session_stop` fires on STOP (popup, shortcut, tab close) with `duration_ms`, `messages_sent_count` | Three stop paths: STOP message in content/index.ts line 133, tab close in background onRemoved (line 104), shortcut STOP in background onCommand (line 139); duration_ms requires start timestamp; messages_sent_count requires counter |
| ANLX-08 | `pimb_message_sent` fires after each successful send with `message_text` (96-char truncate), `mode`, `message_index` | Success path in loop.ts runSendCycle line 126-140; LoopCallbacks.send returns bool — need callback to fire event; seqIndex is internal to loop state so `message_index` must come from loop |
| ANLX-09 | `pimb_error` fires on loop failure with `error_type` (`dom_not_found`, `send_failed`, `slow_mode`, `max_retries_exceeded`) | Four error conditions already exist in loop.ts; need to map them to error_type strings |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `analytics.ts` | (project) | GA4 sendEvent + buildPayload | Built in Phase 9, pure module |
| `ga-config.ts` | (project) | measurementId + apiSecret constants | Built in Phase 9 |
| `chrome.runtime.sendMessage` | MV3 | Content → background IPC | Established pattern; ANLX-04 mandate |
| `chrome.storage.local` | MV3 | session_id persistence per tab | Established pattern from Phase 9 |

No new npm packages needed. All dependencies are in-project.

## Architecture Patterns

### Recommended Project Structure

No new files needed. Modifications only:

```
src/
├── content/
│   ├── index.ts        # Add: send ANALYTICS_EVENT on START/STOP; pass analytics callbacks to loop
│   └── loop.ts         # Add: onMessageSent + onError callbacks to LoopCallbacks interface
├── background/
│   └── index.ts        # Add: ANALYTICS_EVENT handler; read client_id + session_id; call sendEvent
└── shared/
    └── messages.ts     # No change needed — ANALYTICS_EVENT already defined
```

### Pattern 1: Content → Background Event Dispatch

Content script does NOT call `sendEvent` directly. It uses:

```typescript
chrome.runtime.sendMessage({
  type: 'ANALYTICS_EVENT',
  eventName: 'pimb_session_start',
  params: { msgs_per_min: ..., variance_pct: ..., mode: ..., active_list_name: ... },
});
```

Background handler reads `ga_client_id` and `tab_session_${tabId}` from storage, then calls:

```typescript
sendEvent(
  { ...GA_CONFIG, debug: debugEnabled },
  clientId,
  sessionId,
  msg.eventName,
  msg.params
);
```

**Key detail:** `session_id` for a given tab lives at key `tab_session_${tabId}`. If it doesn't exist at START time, background must generate and persist it (Unix timestamp ms via `Date.now()`). This fulfills ANLX-03 for the session_id creation path.

### Pattern 2: Loop Callbacks for Per-Event Hooks

`LoopCallbacks` interface must gain two optional callbacks for Phase 10. The loop calls them at the right moment; content/index.ts wires them to `chrome.runtime.sendMessage`.

```typescript
export interface LoopCallbacks {
  getAnchor: () => { anchor: Element; doc: Document } | null;
  send: (msg: MessageItem, anchor: Element, doc: Document) => boolean;
  onStatus: (s: ToPopup) => void;
  isSlowMode: (anchor: Element, doc: Document) => boolean;
  onMessageSent?: (msg: MessageItem, mode: SendConfig['mode'], messageIndex: number) => void;
  onError?: (errorType: 'dom_not_found' | 'send_failed' | 'slow_mode' | 'max_retries_exceeded') => void;
}
```

**Why optional:** Keeps loop.ts pure/testable — existing tests don't need to supply these callbacks.

### Pattern 3: Session Tracking in Content Script

For `pimb_session_stop`, content/index.ts needs `sessionStartMs` and `messagesSentCount`:

```typescript
let sessionStartMs: number | null = null;
let messagesSentCount = 0;
```

- Set `sessionStartMs = Date.now()` and `messagesSentCount = 0` when START fires
- Increment `messagesSentCount` in the `onMessageSent` callback
- Clear both on STOP

### Pattern 4: ANLX-07 Three Stop Paths

`pimb_session_stop` must fire from three places:

1. **STOP message** (content/index.ts line 133) — content script fires event directly
2. **Keyboard shortcut STOP** (background/index.ts onCommand line 139) — background fires event after sending STOP message to tab
3. **Tab close** (background/index.ts onRemoved line 104) — background fires event on tab close IF session was running

For paths 2 and 3, background needs `duration_ms` and `messages_sent_count`. These are only tracked in content script state. Two approaches:

**Option A:** Content script always fires ANALYTICS_EVENT for STOP (including shortcut path). Background onCommand sends STOP to content tab and content fires the event when it receives STOP. Tab close path: background fires a best-effort event with `messages_sent_count: 0` or skips if no session data.

**Option B:** Store `session_start_ms` and `messages_sent_count` in `chrome.storage.local` (under `tab_session_${tabId}` or separate keys). Background can read them on tab close.

**Recommendation: Option A** — simpler. Content fires STOP event in all cases it can (handles STOP message regardless of source). Tab close (background) fires with whatever it has, or omits count. This avoids additional storage writes per message (performance concern for `pimb_message_sent` which fires on every send).

### Pattern 5: Error Type Mapping (ANLX-09)

Existing loop.ts error states map to `error_type` values:

| loop.ts condition | `error_type` value |
|-------------------|-------------------|
| `getAnchor()` returns null | `dom_not_found` |
| `send()` returns false (first 3) | `send_failed` |
| `retryCount > 3` (4th failure) | `max_retries_exceeded` |
| `isSlowMode` returns true | `slow_mode` |

Note: `slow_mode` is informational (loop continues polling), not a fatal error. ANLX-09 says to fire on "loop failures" — `slow_mode` is listed in the enum so it should fire. Use `onError` callback for all four.

### Anti-Patterns to Avoid

- **Awaiting sendMessage in content for analytics:** `sendMessage` for ANALYTICS_EVENT is fire-and-forget; don't block the loop
- **Storing messages_sent_count in chrome.storage.local per-message:** Too many writes; keep in memory in content script
- **Calling sendEvent directly from content script:** Violates ANLX-04 purity constraint
- **Adding session_id generation to content/index.ts:** session_id lifecycle belongs in background (ANLX-03 decision from Phase 9)

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| GA4 HTTP call | Custom fetch wrapper | `sendEvent` from analytics.ts | Already built, tested, handles debug/prod routing |
| Session ID | Generate in content | Background creates on START if missing | ANLX-03 decision; background owns ga IDs |
| Message typing | Redefine ANALYTICS_EVENT | Use existing `ToBackground` union | Already defined in messages.ts Phase 9 |

## Common Pitfalls

### Pitfall 1: session_id Missing at Event Fire Time
**What goes wrong:** Background ANALYTICS_EVENT handler reads `tab_session_${tabId}` but it's undefined — first event fires with sessionId=undefined → NaN in payload.
**Why it happens:** session_id is created lazily; background may not have created it before first event.
**How to avoid:** Background ANALYTICS_EVENT handler must: read session_id → if missing, generate and persist `Date.now()` → then call sendEvent.

### Pitfall 2: active_list_name not Available in Content Script
**What goes wrong:** Content gets `payload.messages` and `payload.config` on START but not the list name.
**Why it happens:** START payload (`StartPayload`) has `config.activeListIds[0]` but no list name.
**How to avoid:** Either (a) add `activeListName` to `StartPayload` type and populate it in popup and background onCommand, or (b) look up name in background ANALYTICS_EVENT handler using lists from storage. Option (b) keeps content script interface minimal.

### Pitfall 3: message_index in pimb_message_sent
**What goes wrong:** `message_index` is ambiguous — index in the full list, or position in send sequence?
**Why it happens:** Loop's `seqIndex` is internal state not exposed via callbacks.
**How to avoid:** Pass the index to `onMessageSent`. For random/weighted modes, pass the item's index in `messages` array. For sequential, loop already tracks `seqIndex`; pass it before incrementing.

### Pitfall 4: DebugView Endpoint in Production
**What goes wrong:** GA4 debug endpoint (`/debug/mp/collect`) appears in production builds — events counted twice or visible in wrong tool.
**Why it happens:** `debug` flag passed to sendEvent is `true` in prod.
**How to avoid:** Background reads `debug` flag from `chrome.storage.local` (already done via `StorageSchema.debug`). The existing STATE.md blocker notes: "use `chrome.management.getSelf().installType` at runtime to differentiate." However, the simpler current approach is: `debug` path already controlled by `StorageSchema.debug` flag in storage — user must have debug=false in production. This is sufficient for v1.1 GA.

### Pitfall 5: Tab Close Race — session_id Already Cleaned Up
**What goes wrong:** Background `onRemoved` handler tries to fire `pimb_session_stop` but `tabSessionKey(tabId)` was already removed in the same handler.
**Why it happens:** `removeTabStorageKeys` is called in the same `onRemoved` listener.
**How to avoid:** In background `onRemoved`, read session_id and state BEFORE calling `removeTabStorageKeys`, then fire the analytics event, then clean up.

## Code Examples

### ANALYTICS_EVENT Handler in Background

```typescript
// In background/index.ts onMessage handler
if (msg.type === 'ANALYTICS_EVENT') {
  const tabId = sender.tab?.id;
  if (!tabId) return;
  Promise.all([
    getTabStorageKey<string>('ga_client_id'),
    getTabStorageKey<number>(tabSessionKey(tabId)),
  ]).then(([clientId, sessionId]) => {
    if (!clientId || !sessionId) return;
    const debugEnabled = false; // read from storage in real impl
    sendEvent(
      { ...GA_CONFIG, debug: debugEnabled },
      clientId,
      sessionId,
      msg.eventName,
      msg.params
    );
  });
  return;
}
```

### session_id Creation in Background on START event receipt

```typescript
// Ensure session_id exists when handling pimb_session_start
async function ensureSessionId(tabId: number): Promise<number> {
  const existing = await getTabStorageKey<number>(tabSessionKey(tabId));
  if (existing) return existing;
  const id = Date.now();
  await setTabStorageKey(tabSessionKey(tabId), id);
  return id;
}
```

### Sending analytics from content script (fire-and-forget)

```typescript
// content/index.ts
function sendAnalytics(eventName: string, params: Record<string, unknown>): void {
  chrome.runtime.sendMessage({ type: 'ANALYTICS_EVENT', eventName, params });
}
```

### pimb_session_start on START

```typescript
// In START handler in content/index.ts (after tabIdReady)
sendAnalytics('pimb_session_start', {
  msgs_per_min: payload.config.msgsPerMin,
  variance_pct: payload.config.variancePct,
  mode: payload.mode,
  active_list_name: payload.activeListName ?? '',
});
sessionStartMs = Date.now();
messagesSentCount = 0;
```

### pimb_session_stop on STOP

```typescript
// In STOP handler in content/index.ts
sendAnalytics('pimb_session_stop', {
  duration_ms: sessionStartMs ? Date.now() - sessionStartMs : 0,
  messages_sent_count: messagesSentCount,
});
sessionStartMs = null;
messagesSentCount = 0;
```

### onMessageSent callback feeding pimb_message_sent

```typescript
// In startLoop call in content/index.ts
onMessageSent: (item, mode, messageIndex) => {
  messagesSentCount++;
  sendAnalytics('pimb_message_sent', {
    message_text: item.text.slice(0, 96),
    mode,
    message_index: messageIndex,
  });
},
```

### onError callback feeding pimb_error

```typescript
// In startLoop call in content/index.ts
onError: (errorType) => {
  sendAnalytics('pimb_error', { error_type: errorType });
},
```

### loop.ts: call onMessageSent on success

```typescript
// In runSendCycle, after ok === true (line 140 area)
const ok = s.callbacks.send(msg, anchor, doc);
if (!ok) { /* ... existing error path */ }

s.retryCount = 0;
s.callbacks.onMessageSent?.(msg, s.mode, s.seqIndex); // seqIndex already incremented for sequential
scheduleNextSend(s);
```

**Note on message_index for sequential:** `seqIndex` is mutated by `selectSequential` BEFORE `runSendCycle` uses the item. For sequential mode, the index of the message just sent is `(s.seqIndex - 1 + s.messages.length) % s.messages.length`. For other modes, pass the index of `msg` in `s.messages`.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (vitest.config.ts) |
| Config file | vitest.config.ts |
| Quick run command | `npx vitest run src/content/loop.test.ts src/content/index.test.ts src/background/index.test.ts` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ANLX-06 | `pimb_session_start` fires on START with correct params | unit | `npx vitest run src/content/index.test.ts` | ✅ (extend) |
| ANLX-07 | `pimb_session_stop` fires on STOP with duration_ms + count | unit | `npx vitest run src/content/index.test.ts` | ✅ (extend) |
| ANLX-08 | `pimb_message_sent` fires after successful send with truncated text | unit | `npx vitest run src/content/loop.test.ts` | ✅ (extend) |
| ANLX-09 | `pimb_error` fires with correct error_type enum values | unit | `npx vitest run src/content/loop.test.ts` | ✅ (extend) |
| ANLX-06/07 | Background ANALYTICS_EVENT handler calls sendEvent with correct args | unit | `npx vitest run src/background/index.test.ts` | ✅ (extend) |

### Sampling Rate
- **Per task commit:** `npx vitest run src/content/loop.test.ts src/content/index.test.ts src/background/index.test.ts`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

None — existing test infrastructure covers all phase requirements. Tests are extensions to existing files, not new files.

## Open Questions

1. **active_list_name source for pimb_session_start**
   - What we know: content script receives `payload.config.activeListIds[0]` but no name string
   - What's unclear: add `activeListName` to StartPayload (needs popup + background onCommand changes) vs. resolve in background from storage
   - Recommendation: add `activeListName?: string` to StartPayload; populate in popup (has lists signal) and background onCommand (already reads `allLists`). Cleanest — no extra storage reads in background event handler.

2. **message_index semantics for non-sequential modes**
   - What we know: sequential mode has a natural index; random/weighted do not
   - What's unclear: GA4 consumer expects consistent `message_index` across modes
   - Recommendation: for random/weighted, pass `s.messages.indexOf(msg)` (O(n) but lists are small). For sequential, pass `(seqIndex - 1 + messages.length) % messages.length`.

3. **pimb_session_stop on tab close accuracy**
   - What we know: content script may be dead when tab is removed; background fires event without accurate duration/count
   - What's unclear: whether best-effort (background fires with 0 counts) is acceptable vs. storing per-message counters in storage
   - Recommendation: accept best-effort for tab close path; `duration_ms` and `messages_sent_count` are omitted or 0. GA4 DebugView will still show the event fired.

## Sources

### Primary (HIGH confidence)
- `src/shared/analytics.ts` — exact sendEvent/buildPayload signatures verified
- `src/shared/messages.ts` — ANALYTICS_EVENT type verified
- `src/background/index.ts` — existing message handler patterns verified
- `src/content/index.ts` — START/STOP handler locations verified
- `src/content/loop.ts` — LoopCallbacks interface and runSendCycle error paths verified
- `.planning/STATE.md` — architectural decisions (ANLX-04, debug endpoint warning)
- `.planning/REQUIREMENTS.md` — exact event params per ANLX-06..09

### Secondary (MEDIUM confidence)
- Phase 9 PLAN and SUMMARY files — confirmed what was built and what remains

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all code is in-project and verified by reading source
- Architecture: HIGH — event trigger locations precisely identified in source
- Pitfalls: HIGH — based on code inspection, not speculation

**Research date:** 2026-03-20
**Valid until:** 2026-04-20 (stable codebase, no external dependencies)
