---
phase: quick-1
plan: "01"
subsystem: popup-state + popup-ui
tags: [isDirty, signals, chips, multi-select, config-layout]
dependency_graph:
  requires: []
  provides: [activeListIds-array, isDirty-deep-compare, config-chips-ui]
  affects: [popup/state, popup/ConfigView, popup/ListsView, background/index]
tech_stack:
  added: []
  patterns: [JSON-snapshot-diff, preact-signals-computed]
key_files:
  created: []
  modified:
    - src/shared/types.ts
    - src/popup/state.ts
    - src/popup/views/ConfigView.tsx
    - src/popup/views/ListsView.tsx
    - src/popup/components/ListSelector.tsx
    - src/background/index.ts
    - src/popup/state.test.ts
    - src/shared/storage.test.ts
    - src/content/loop.test.ts
decisions:
  - "deleteList removes id from activeListIds without selecting a replacement (filter only)"
  - "isDirty uses JSON.stringify snapshot comparison; stored in module-level vars updated after save and after load"
  - "ListsView header click toggles id in activeListIds array (adds if absent, removes if present)"
metrics:
  duration_seconds: 480
  completed_date: "2026-03-17"
  tasks_completed: 2
  tasks_total: 3
  files_modified: 9
---

# Quick-1 Plan 01: isDirty fix + activeListIds + ConfigView chips

One-liner: isDirty deep-compare via JSON snapshots; activeListId→activeListIds array; ConfigView single-row + chip multi-select.

## Tasks Completed

| Task | Name | Commit |
|------|------|--------|
| 1 | activeListId→activeListIds + isDirty fix | f9a28b6 |
| 2 | ConfigView single-row layout + chips | c6c9fc6 |

## Task 3: Checkpoint (awaiting human verification)

Visual/functional verification required before marking complete.

## Changes Made

**src/shared/types.ts:** `activeListId: string` → `activeListIds: string[]` in `SendConfig`.

**src/popup/state.ts:**
- Default value `activeListIds: []`
- `activeList` computed uses `.find((l) => activeListIds.includes(l.id))`
- `scheduleSave` compares JSON snapshots of lists and config; skips `isDirty = true` if unchanged
- `loadFromStorage` initializes snapshots after loading, before setting `loaded = true`
- `deleteList` filters id from `activeListIds` without selecting a replacement

**src/popup/views/ConfigView.tsx:** Single `flex` row for Velocidade/Variação/Modo; chips section with toggle/deselect for all lists.

**src/popup/views/ListsView.tsx:** `handleHeaderClick` toggles id in/out of `activeListIds`; `isActive` uses `.includes()`.

**src/background/index.ts:** `config.activeListIds[0]` for keyboard shortcut.

**Tests:** All `activeListId` references updated; deleteList tests rewritten for array behavior; isDirty deep-compare tests added.

## Deviations from Plan

None — plan executed exactly as written.

## Self-Check

- [x] f9a28b6 exists in git log
- [x] c6c9fc6 exists in git log
- [x] 56/56 tests pass
- [x] No `activeListId` (singular) remaining in source files (except ListSelector.tsx variable names which use the new array)

## Self-Check: PASSED
