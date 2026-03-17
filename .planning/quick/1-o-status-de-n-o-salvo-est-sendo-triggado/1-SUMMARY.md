---
phase: quick-1
plan: "01"
subsystem: popup-state + popup-ui
tags: [isDirty, signals, chips, multi-select, config-layout, migration, admin]
dependency_graph:
  requires: []
  provides: [activeListIds-array, isDirty-deep-compare, config-chips-ui, storage-migration, admin-tab]
  affects: [popup/state, popup/App, popup/ConfigView, popup/ListsView, popup/AdminView, background/index]
tech_stack:
  added: []
  patterns: [JSON-snapshot-diff, preact-signals-computed, storage-migration, session-auth]
key_files:
  created:
    - src/popup/views/AdminView.tsx
  modified:
    - src/shared/types.ts
    - src/popup/state.ts
    - src/popup/views/ConfigView.tsx
    - src/popup/views/ListsView.tsx
    - src/popup/components/ListSelector.tsx
    - src/popup/App.tsx
    - src/background/index.ts
    - src/popup/state.test.ts
    - src/shared/storage.test.ts
    - src/content/loop.test.ts
decisions:
  - "deleteList removes id from activeListIds without selecting a replacement"
  - "isDirty uses JSON.stringify snapshot comparison updated after save and after load"
  - "Migration: loadFromStorage and onChanged both convert activeListId string to activeListIds array"
  - "Admin auth is session-only (signal in module scope, resets on popup close)"
  - "Debug toggle stored in component signal, not persisted to storage"
metrics:
  duration_seconds: 600
  completed_date: "2026-03-17"
  tasks_completed: 4
  tasks_total: 4
  files_modified: 11
---

# Quick-1 Plan 01: isDirty fix + activeListIds + ConfigView chips + Admin tab

One-liner: isDirty deep-compare via JSON snapshots; activeListId→activeListIds with migration; ConfigView single-row + chip multi-select; Admin tab with password gate, reset and debug toggle.

## Tasks Completed

| Task | Name | Commit |
|------|------|--------|
| 1 | activeListId→activeListIds + isDirty fix | f9a28b6 |
| 2 | ConfigView single-row layout + chips | c6c9fc6 |
| 3 | Storage migration for old activeListId format | cad8fd9 |
| 4 | Admin tab with password gate, reset, debug toggle | 65fae9e |

## Changes Made

**src/shared/types.ts:** `activeListId: string` → `activeListIds: string[]` in `SendConfig`.

**src/popup/state.ts:**
- Default `activeListIds: []`
- `activeList` computed uses `.find((l) => activeListIds.includes(l.id))`
- `scheduleSave` skips `isDirty = true` when JSON snapshots match
- `loadFromStorage` migrates old `activeListId` string to `activeListIds` array
- `onChanged` listener applies same migration
- `deleteList` filters id from `activeListIds` without selecting replacement

**src/popup/views/ConfigView.tsx:** Single flex row for Velocidade/Variação/Modo; chips section for multi-list selection.

**src/popup/views/ListsView.tsx:** Header click toggles id in/out of `activeListIds`; `isActive` uses `.includes()`.

**src/popup/views/AdminView.tsx (new):** Debug toggle (component signal) + Resetar memória button (clears storage, reloads state).

**src/popup/App.tsx:** Admin tab visible always; clicking shows inline password input (`#123`); session auth stored in module signal.

**src/background/index.ts:** `config.activeListIds[0]` for keyboard shortcut.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Storage migration for activeListId→activeListIds**
- Found during: human verification (checkpoint)
- Issue: cached storage had `activeListId: string`; `.includes()` on undefined crashed
- Fix: migration in `loadFromStorage` and `onChanged` converts old format to array
- Files modified: src/popup/state.ts
- Commit: cad8fd9

**2. [Rule 2 - Addition requested at checkpoint] Admin tab**
- Found during: human verification (checkpoint)
- Issue: user requested Admin tab with password, reset, debug toggle
- Fix: new AdminView.tsx + updated App.tsx with inline password gate
- Files modified: src/popup/App.tsx, src/popup/views/AdminView.tsx (new)
- Commit: 65fae9e

## Self-Check

- [x] f9a28b6 exists
- [x] c6c9fc6 exists
- [x] cad8fd9 exists
- [x] 65fae9e exists
- [x] 56/56 tests pass
- [x] src/popup/views/AdminView.tsx created

## Self-Check: PASSED
