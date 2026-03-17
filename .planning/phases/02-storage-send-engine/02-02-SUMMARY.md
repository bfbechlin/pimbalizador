---
phase: 02-storage-send-engine
plan: 02
subsystem: automation
tags: [typescript, chrome-extension, vitest, tdd, loop, timing]

requires:
  - phase: 02-01
    provides: StorageSchema types, getStorageKey/setStorageKey, ToContent START/STOP, ToPopup STATUS

provides:
  - calcInterval/selectRandom/selectWeighted/selectSequential pure functions (src/content/loop.ts)
  - startLoop/stopLoop send loop engine with recursive setTimeout
  - pollForChatReconnect (anchor-gone recovery) and 3-retry DOM-fail path
  - START/STOP message handling in content/index.ts
  - runtime debug flag replacing __DEBUG__ compile-time constant

affects: [02-03-popup-ui]

tech-stack:
  added: []
  patterns:
    - "Recursive setTimeout (never setInterval) for loop scheduling"
    - "Callback injection (LoopCallbacks) for testable loop engine"
    - "retryCount <= 3 → 3 retrying broadcasts then error on 4th failure"

key-files:
  created:
    - src/content/loop.ts
    - src/content/loop.test.ts
  modified:
    - src/content/index.ts

key-decisions:
  - "retryCount <= 3 threshold emits 3 retrying broadcasts before error (4 total failures)"
  - "LoopCallbacks injection pattern keeps loop.ts pure and directly testable without DOM mocks in loop module"
  - "debugEnabled initialized from chrome.storage + onChanged listener replaces __DEBUG__ compile flag"

patterns-established:
  - "TDD: RED (import fails) → GREEN (implement to pass) committed separately"
  - "LoopCallbacks interface isolates DOM ops from timing logic"

requirements-completed: [LOOP-01, LOOP-02, LOOP-03, LOOP-04, LOOP-05, CTRL-01, CTRL-02]

duration: 10min
completed: 2026-03-17
---

# Phase 2 Plan 02: Send Loop Engine Summary

**Recursive setTimeout send loop with variance timing, 3-mode selection (random/weighted/sequential), anchor-gone polling recovery, and 3-retry DOM-fail path wired into content/index.ts**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-03-17T01:16:34Z
- **Completed:** 2026-03-17T01:28:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- loop.ts: 4 pure exported functions + startLoop/stopLoop engine with recursive setTimeout
- pollForChatReconnect separates anchor-gone from DOM-fail retry paths
- 13 unit tests covering distribution stats, timing, retry count, and anchor recovery
- content/index.ts: START/STOP handlers, debug migration from __DEBUG__ to runtime flag

## Task Commits

1. **Task 1 (TDD GREEN): pure functions + loop engine** - `cc4e891` (feat)
2. **Task 2: wire into content/index.ts** - `ca19570` (feat)

## Files Created/Modified
- `src/content/loop.ts` - calcInterval, selectRandom/Weighted/Sequential, startLoop, stopLoop
- `src/content/loop.test.ts` - 13 unit tests for all loop behaviors
- `src/content/index.ts` - START/STOP handlers, debugEnabled runtime flag, stopLoop in cleanup

## Decisions Made
- `retryCount <= 3` threshold: plan says "retries 3 times then stops" — means 3 retrying broadcasts before error; initial implementation used `< 3` (only 2 retrying calls), fixed to `<= 3`
- LoopCallbacks injection: keeps loop.ts free of module-level DOM imports, all DOM ops injected as callbacks
- debugEnabled via `getStorageKey('debug') + chrome.storage.onChanged` replaces build-time `__DEBUG__`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] retry threshold off-by-one**
- **Found during:** Task 1 (GREEN phase, first test run)
- **Issue:** `retryCount < 3` only produced 2 retrying broadcasts; plan/test expected 3
- **Fix:** Changed to `retryCount <= 3` — 3 retrying + 1 error on 4th failure
- **Files modified:** src/content/loop.ts
- **Verification:** all 13 tests pass
- **Committed in:** cc4e891

---

**Total deviations:** 1 auto-fixed (Rule 1 - off-by-one in retry threshold)
**Impact on plan:** Required for correct retry count behavior. No scope creep.

## Issues Encountered
- `npx tsc --noEmit` unavailable (typescript not in project bin) — used `npm run build` (vite) as type check proxy; build clean.

## Next Phase Readiness
- Loop engine complete; popup (Phase 3) can drive via START/STOP messages
- No blockers

---
*Phase: 02-storage-send-engine*
*Completed: 2026-03-17*
