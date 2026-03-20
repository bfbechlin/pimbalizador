---
phase: 10-analytics-events-adminview
plan: 01
subsystem: analytics
tags: [ga4, analytics, loop, background, chrome-extension]

requires:
  - phase: 09-analytics-foundation
    provides: sendEvent, ga_client_id, ANALYTICS_EVENT message type, GA_CONFIG

provides:
  - LoopCallbacks.onMessageSent + onError optional callbacks
  - loop.ts fires callbacks at all error/success points
  - background ANALYTICS_EVENT handler with ensureSessionId
  - pimb_session_stop fired on tab close when session running
  - StartPayload.activeListName field
  - shortcut START passes activeListName

affects: [10-02-content-wiring, content/index.ts analytics integration]

tech-stack:
  added: []
  patterns:
    - "Analytics callbacks injected via LoopCallbacks — loop stays pure/testable"
    - "ANALYTICS_EVENT routed through background service worker (content never calls fetch)"
    - "ensureSessionId: lazy create session_id per tab, persist in storage"
    - "Tab-close analytics: best-effort (duration_ms=0) since content script is dead"

key-files:
  created: []
  modified:
    - src/content/loop.ts
    - src/content/loop.test.ts
    - src/shared/messages.ts
    - src/background/index.ts
    - src/background/index.test.ts

key-decisions:
  - "onMessageSent index: sequential uses (seqIndex-1+len)%len; random uses indexOf(msg)"
  - "onError fires before pollForChatReconnect/pollForSlowModeEnd/scheduleRetry and after stopLoop for max_retries"
  - "ANALYTICS_EVENT handler returns early (no sendResponse needed) — fire-and-forget"
  - "Tab-close pimb_session_stop uses Promise.all then finally for cleanup ordering"

patterns-established:
  - "Analytics callback pattern: optional fn in LoopCallbacks, called via optional chaining"

requirements-completed: [ANLX-06, ANLX-07, ANLX-08, ANLX-09]

duration: 8min
completed: 2026-03-20
---

# Phase 10 Plan 01: Analytics Infrastructure Summary

**Loop analytics callbacks (onMessageSent/onError) + background ANALYTICS_EVENT handler with session management and tab-close stop event**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-03-20T17:18:00Z
- **Completed:** 2026-03-20T17:22:00Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Extended LoopCallbacks with onMessageSent (post-send) and onError (4 error types) optional callbacks
- Added ANALYTICS_EVENT handler in background with ensureSessionId (lazy-create per tab)
- Background fires pimb_session_stop before cleanup when tab closes with active session
- StartPayload gains activeListName; shortcut START passes it through
- Full test suite: 101 tests passing (22 loop, 13 background)

## Task Commits

1. **Task 1: onMessageSent + onError callbacks in loop.ts** - `7d3493c` (feat)
2. **Task 2: ANALYTICS_EVENT handler + pimb_session_stop + activeListName** - `086322e` (feat)

## Files Created/Modified

- `src/content/loop.ts` - LoopCallbacks extended; callbacks called at 4 error points + success
- `src/content/loop.test.ts` - 7 new analytics callback tests
- `src/shared/messages.ts` - activeListName added to StartPayload
- `src/background/index.ts` - ANALYTICS_EVENT handler, ensureSessionId, pimb_session_stop on tab close, activeListName in shortcut START
- `src/background/index.test.ts` - updated onRemoved test (async), updated START payload assertion, 4 new analytics tests

## Decisions Made

- sequential messageIndex computed as `(seqIndex-1+len)%len` since seqIndex already incremented by selectMessage
- random messageIndex uses `indexOf(msg)` (msg is the pendingMsg reference from scheduleNextSend)
- pimb_session_stop fires best-effort (duration_ms:0, messages_sent_count:0) — content is dead on tab close
- ANALYTICS_EVENT handler guards on `!clientId` — won't fire if extension never initialized

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed pimb_session_stop test assertion**
- **Found during:** Task 2 verification
- **Issue:** Test checked `fetch` URL for 'pimb_session_stop' but event name is in request body, not URL
- **Fix:** Parse fetch body JSON and assert on `events[0].name`
- **Files modified:** src/background/index.test.ts
- **Verification:** Test passes
- **Committed in:** 086322e (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (bug in test assertion)
**Impact on plan:** Necessary fix, no scope creep.

## Issues Encountered

None beyond the test assertion fix above.

## Next Phase Readiness

- All infrastructure is in place for Plan 02 (content/index.ts wiring)
- Plan 02 needs to: wire onMessageSent/onError into content/index.ts, send ANALYTICS_EVENT messages for session start/stop/message events, pass activeListName from START payload

---
*Phase: 10-analytics-events-adminview*
*Completed: 2026-03-20*
