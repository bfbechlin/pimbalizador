---
phase: 04-multi-tab-state-popup-sync
plan: 02
subsystem: storage
tags: [chrome-extension, multi-tab, storage, content-script, popup]

requires:
  - phase: 04-multi-tab-state-popup-sync plan 01
    provides: tabStateKey/tabConfigKey/tabChatKey helpers, getTabStorageKey/setTabStorageKey, GET_TAB_ID message types

provides:
  - Content script discovers tabId via GET_TAB_ID on init and writes all state to per-tab keys
  - Popup loadFromStorage queries active tab and reads per-tab state/config/chat keys
  - Popup scheduleSave writes config to tab_config_${activeTabId}
  - Popup onChanged listener filters updates by activeTabId keys only

affects: [popup ui, background cleanup, phase 05]

tech-stack:
  added: []
  patterns:
    - "tabIdReady promise guards against race where START fires before GET_TAB_ID resolves"
    - "Popup exports activeTabId for test access and onChanged filtering"

key-files:
  created: []
  modified:
    - src/content/index.ts
    - src/content/index.test.ts
    - src/popup/state.ts
    - src/popup/state.test.ts

key-decisions:
  - "vi.doMock + vi.resetModules used for per-test content script module isolation (vi.mock hoists, can't be nested)"
  - "activeTabId exported from state.ts as mutable let (not signal) — tests set it directly for onChanged filtering tests"

patterns-established:
  - "Content script: all storage writes go to per-tab keys; global runState key fully eliminated"
  - "Popup: loadFromStorage always queries active tab first; no-tab fallback uses defaults"

requirements-completed: [TAB-01, TAB-02, TAB-03, SYNC-01, SYNC-02, SYNC-03]

duration: 3min
completed: 2026-03-18
---

# Phase 04 Plan 02: Multi-Tab State + Popup Sync (Content + Popup Refactor) Summary

**Content script writes tab_state/tab_chat per-tab keys via GET_TAB_ID discovery; popup reads/writes/listens on active tab's keyed storage, eliminating global runState/config collision**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-18T02:17:57Z
- **Completed:** 2026-03-18T02:21:04Z
- **Tasks:** 3 of 3 (all complete, UAT approved)
- **Files modified:** 4

## Accomplishments

- Content script sends GET_TAB_ID on init, stores tabId in `myTabId`, guards START with `tabIdReady` promise
- All content script runState writes migrated from `setStorageKey('runState')` to `setTabStorageKey(tabStateKey(myTabId))`
- Chat status writes added to `sendStatus()` writing to `tab_chat_${tabId}`
- Popup `loadFromStorage` queries active tab via `chrome.tabs.query`, reads per-tab keys for state/config/chat
- Popup `scheduleSave` writes config to `tab_config_${activeTabId}` instead of global config key
- Popup `onChanged` listener rebuilt to filter by `tabStateKey/tabConfigKey/tabChatKey(activeTabId)`, removing global `changes.runState` / `changes.config` handlers
- Full test suite: 72 tests passing

## Task Commits

1. **Task 1: Content script tabId discovery + per-tab writes** - `2adacd7` (feat)
2. **Task 2: Popup state per-tab reads/onChanged/scheduleSave** - `9d6a9d7` (feat)
3. **Task 3: UAT — multi-tab independence verification** - human-verify checkpoint (approved)

## Files Created/Modified

- `src/content/index.ts` - Added GET_TAB_ID init, tabIdReady guard, per-tab state+chat writes, removed global runState writes
- `src/content/index.test.ts` - Added tabId discovery tests using vi.doMock + vi.resetModules isolation
- `src/popup/state.ts` - Refactored loadFromStorage (per-tab reads), scheduleSave (per-tab config), onChanged (activeTabId filter)
- `src/popup/state.test.ts` - Added SYNC-01, SYNC-02, SYNC-03 tests; updated existing tests to include chrome.tabs.query mock

## Decisions Made

- `vi.doMock` + `vi.resetModules` instead of nested `vi.mock` for content script tests — vitest hoists `vi.mock` regardless of nesting, so per-test module isolation requires `doMock` + `resetModules`
- `activeTabId` exported as plain `let` (not signal) — only needs to be read synchronously for key construction, not reactive

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

- Initial test approach used nested `vi.mock` calls which vitest hoists to top-level — all tests shared a single mock factory, causing `capturedHandler` reference errors. Fixed by switching to `vi.doMock` + `vi.resetModules` pattern.

## Next Phase Readiness

- TAB-01, TAB-02, TAB-03, SYNC-01, SYNC-02, SYNC-03 requirements complete
- UAT approved: two-tab independence verified in live browser
- Phase 5 (keyboard shortcuts) ready to begin

---
*Phase: 04-multi-tab-state-popup-sync*
*Completed: 2026-03-18*
