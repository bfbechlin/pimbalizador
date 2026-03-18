---
phase: 04-multi-tab-state-popup-sync
plan: 01
subsystem: storage
tags: [chrome-extension, storage, background, per-tab, vitest]

requires: []
provides:
  - tabStateKey/tabConfigKey/tabChatKey key helper functions in types.ts
  - getTabStorageKey/setTabStorageKey/removeTabStorageKeys in storage.ts
  - GET_TAB_ID/TAB_ID_RESPONSE message types in messages.ts
  - Background GET_TAB_ID handler returning sender.tab.id
  - Background onRemoved cleanup of per-tab storage keys
  - Background per-tab icon logic via tab_state_ onChanged regex
  - Background commands toggle using per-tab keys
affects: [04-02, 04-03, content, popup]

tech-stack:
  added: []
  patterns:
    - "Per-tab storage keys: tab_state_${tabId}, tab_config_${tabId}, tab_chat_${tabId}"
    - "Dynamic storage via getTabStorageKey/setTabStorageKey (string keys, not keyof StorageSchema)"
    - "StorageSchema = global-only (lists, debug); per-tab state not in schema"

key-files:
  created:
    - src/background/index.test.ts
  modified:
    - src/shared/types.ts
    - src/shared/storage.ts
    - src/shared/storage.test.ts
    - src/shared/messages.ts
    - src/background/index.ts

key-decisions:
  - "StorageSchema trimmed to lists+debug only; config/runState removed (now per-tab)"
  - "Dynamic tab storage helpers accept string keys (not typed keyof) for flexibility"
  - "OffscreenCanvas mock requires class constructor not arrow function for vitest"
  - "commands toggle uses chrome.storage.local.get (Promise, not callback) for await compatibility"

requirements-completed: [TAB-01, TAB-02, TAB-04, TAB-05]

duration: 3min
completed: 2026-03-18
---

# Phase 04 Plan 01: Shared Types + Background Per-Tab Refactor Summary

**Per-tab storage key helpers, dynamic storage functions, and background script fully refactored to key all state by tabId (tab_state_N, tab_config_N, tab_chat_N) with tab cleanup and per-tab icon logic**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-18T02:13:18Z
- **Completed:** 2026-03-18T02:16:09Z
- **Tasks:** 2
- **Files modified:** 5 modified, 1 created

## Accomplishments

- Trimmed StorageSchema to global-only keys (lists, debug); config/runState removed
- Added tabStateKey/tabConfigKey/tabChatKey helpers + ChatStatus type to types.ts
- Added getTabStorageKey/setTabStorageKey/removeTabStorageKeys to storage.ts with tests
- Added ToBackground/FromBackground message types (GET_TAB_ID/TAB_ID_RESPONSE)
- Background fully refactored: GET_TAB_ID handler, per-tab onChanged icon, onRemoved storage cleanup, commands toggle reads per-tab keys
- Created background/index.test.ts (7 tests covering all new behaviors)
- Full suite: 65 tests passing, no regressions

## Task Commits

1. **Task 1: Shared types, storage helpers, messages** - `b8ff189` (feat)
2. **Task 2: Background script refactor + tests** - `0fc4688` (feat)

## Files Created/Modified

- `src/shared/types.ts` - Removed config/runState from StorageSchema; added ChatStatus, tab key helpers
- `src/shared/storage.ts` - Added getTabStorageKey, setTabStorageKey, removeTabStorageKeys
- `src/shared/storage.test.ts` - Updated for new schema; added tab helper test cases
- `src/shared/messages.ts` - Added ToBackground/FromBackground with GET_TAB_ID/TAB_ID_RESPONSE
- `src/background/index.ts` - Full rewrite: per-tab icon, GET_TAB_ID handler, onRemoved cleanup, commands toggle
- `src/background/index.test.ts` - Created: 7 tests for all background behaviors

## Decisions Made

- `StorageSchema` trimmed to `lists` + `debug` only; `config` and `runState` become per-tab dynamic keys outside the schema type
- Dynamic tab helpers use `string` keys (not `keyof StorageSchema`) to support arbitrary `tab_state_N` patterns
- `OffscreenCanvas` mock in vitest must be a `class` (constructor), not an arrow function
- `commands toggle` uses `await chrome.storage.local.get(...)` (Promise-based) — tests mock with `mockResolvedValue`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] OffscreenCanvas mock as class constructor**
- **Found during:** Task 2 test authoring
- **Issue:** Plan's mock used `vi.fn(() => ({...}))` — not a valid constructor, throws at `new OffscreenCanvas()`
- **Fix:** Replaced with `class MockOffscreenCanvas { getContext() {...} }`
- **Files modified:** src/background/index.test.ts
- **Verification:** `npx vitest run src/background/index.test.ts` exits 0
- **Committed in:** 0fc4688

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug in test mock)
**Impact on plan:** Fix needed for tests to pass. No scope change.

## Issues Encountered

None beyond the OffscreenCanvas mock fix above.

## Next Phase Readiness

- All per-tab storage infrastructure in place for content script (04-02) and popup (04-03) to consume
- content/index.ts still uses `setStorageKey('runState', ...)` — will be refactored in 04-02
- popup/state.ts still reads global config/runState — will be refactored in 04-03
- No blockers

---
*Phase: 04-multi-tab-state-popup-sync*
*Completed: 2026-03-18*

## Self-Check: PASSED

All files present. All commits verified.
