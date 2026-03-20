---
phase: 02-storage-send-engine
plan: 01
subsystem: storage
tags: [typescript, chrome-extension, storage, messaging]

requires: []
provides:
  - StorageSchema, MessageItem, MessageList, SendConfig interfaces (src/shared/types.ts)
  - getStorageKey/setStorageKey generic wrappers over chrome.storage.local
  - Extended ToContent with START/STOP, ToPopup STATUS with retrying/slow-mode-wait
affects: [02-02-send-loop, 02-03-popup-ui]

tech-stack:
  added: []
  patterns:
    - "Storage wrapper: generic over StorageSchema keys for compile-time type safety"
    - "Separate storage keys — no single-blob writes to chrome.storage.local"

key-files:
  created:
    - src/shared/types.ts
    - src/shared/storage.ts
    - src/shared/storage.test.ts
  modified:
    - src/shared/messages.ts

key-decisions:
  - "chrome.runtime mock must include lastError: undefined — absent runtime causes TypeError in test callbacks"
  - "StartPayload keeps mode redundant with config.mode for explicit access in send loop handler"

patterns-established:
  - "TDD: write failing tests first (chrome mock stub), then implement"
  - "chrome.runtime.lastError checked via callback pattern (not Promise-native chrome.storage)"

requirements-completed: [STOR-01, STOR-02, STOR-03]

duration: 10min
completed: 2026-03-16
---

# Phase 2 Plan 01: Storage Contracts Summary

**Typed chrome.storage.local wrapper with StorageSchema generic keys + extended message union (START/STOP/retrying/slow-mode-wait)**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-03-16T22:13:00Z
- **Completed:** 2026-03-16T22:15:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- types.ts: 4 interfaces (MessageItem, MessageList, SendConfig, StorageSchema)
- storage.ts: getStorageKey/setStorageKey generic over StorageSchema keys, separate-key writes
- messages.ts: START (with StartPayload), STOP, retrying, slow-mode-wait added backward-compatibly
- 5 unit tests all green

## Task Commits

1. **Task 1 RED: failing storage tests** - `1c27b95` (test)
2. **Task 1 GREEN: types.ts + storage.ts** - `2f9bb46` (feat)
3. **Task 2: extend message union** - `b11a13c` (feat)

## Files Created/Modified
- `src/shared/types.ts` - StorageSchema, MessageItem, MessageList, SendConfig
- `src/shared/storage.ts` - getStorageKey/setStorageKey wrappers
- `src/shared/storage.test.ts` - 5 unit tests for storage wrapper
- `src/shared/messages.ts` - START, STOP, retrying, slow-mode-wait variants

## Decisions Made
- chrome mock needs `runtime: { lastError: undefined }` — the callback-style chrome.storage.local API checks `chrome.runtime.lastError` inside callbacks; without it tests throw TypeError
- StartPayload duplicates `mode` from config for convenient access in send loop without destructuring

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] chrome.runtime missing from test mock**
- **Found during:** Task 1 (GREEN phase, first test run)
- **Issue:** Mock only had `chrome.storage` — storage.ts reads `chrome.runtime.lastError` in callbacks, causing TypeError
- **Fix:** Added `runtime: { lastError: undefined }` to vi.stubGlobal mock
- **Files modified:** src/shared/storage.test.ts
- **Verification:** 5/5 tests pass
- **Committed in:** 2f9bb46

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug in test mock)
**Impact:** Necessary for tests to run. No scope creep.

## Issues Encountered
- No TypeScript compiler in node_modules (.bin/tsc absent) — used `npm run build` (vite) as type check proxy. Build succeeded with no errors.

## Next Phase Readiness
- All contracts ready for 02-02 (send loop) to import directly
- No blockers

---
*Phase: 02-storage-send-engine*
*Completed: 2026-03-16*
