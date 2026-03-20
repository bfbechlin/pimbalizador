---
phase: 08-tech-debt-cleanup
plan: "01"
subsystem: loop, popup
tags: [tests, storage, ui, dead-code]
dependency_graph:
  requires: []
  provides: [loop-slow-mode-test-coverage, loop-seqindex-reset-test-coverage, debug-storage-persistence, preview-ungated]
  affects: [src/content/loop.test.ts, src/popup/views/AdminView.tsx, src/popup/views/ControlView.tsx]
tech_stack:
  added: []
  patterns: [setStorageKey for signal side-effects, vitest fake timers for poll loops]
key_files:
  created: []
  modified:
    - src/content/loop.test.ts
    - src/popup/views/AdminView.tsx
    - src/popup/views/ControlView.tsx
  deleted:
    - src/popup/components/StatusAvatar.tsx
decisions:
  - "pollForSlowModeEnd resolves then scheduleNextSend fires (1000ms delay) — test must advance POLL+interval ms to see send"
metrics:
  duration: 7m
  completed_date: "2026-03-18"
  tasks_completed: 2
  files_changed: 4
---

# Phase 08 Plan 01: Tech Debt Gaps Summary

**One-liner:** Loop slow-mode path and seqIndex reset covered by tests; debug toggle persists to storage; preview visible when stopped; StatusAvatar dead code removed.

## Tasks Completed

| # | Name | Commit | Files |
|---|------|--------|-------|
| 1 | Add slow mode + seqIndex reset tests | 5222fbe | src/content/loop.test.ts |
| 2 | Fix debug toggle + ungate preview + delete StatusAvatar | 0d01fb5 | AdminView.tsx, ControlView.tsx, StatusAvatar.tsx (deleted) |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Slow mode test needed extra 1000ms after poll resolves**
- **Found during:** Task 1 (RED phase)
- **Issue:** After pollForSlowModeEnd resolves, scheduleNextSend sets a new 1000ms timer before runSendCycle calls send. Test plan said advance 3000ms but needed 3000+1000.
- **Fix:** Changed `advanceTimersByTimeAsync(3000)` to `advanceTimersByTimeAsync(3000 + 1000)` in the slow mode test.
- **Files modified:** src/content/loop.test.ts
- **Commit:** 5222fbe

## Self-Check

- [x] `src/content/loop.test.ts` exists and has both new tests
- [x] `src/popup/views/AdminView.tsx` contains `setStorageKey.*debug`
- [x] `src/popup/views/ControlView.tsx` contains `hasActiveLists && preview !== null`
- [x] `src/popup/components/StatusAvatar.tsx` does not exist
- [x] 74 tests pass, build green
- [x] Commits 5222fbe and 0d01fb5 exist

## Self-Check: PASSED
