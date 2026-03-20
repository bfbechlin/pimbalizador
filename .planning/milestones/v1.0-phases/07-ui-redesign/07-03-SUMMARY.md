---
phase: 07-ui-redesign
plan: "03"
subsystem: popup-shell
tags: [dark-theme, tab-nav, badge-colors, cleanup]
dependency_graph:
  requires: [07-01, 07-02]
  provides: [popup-dark-shell, admin-panel, badge-colors]
  affects: [App.tsx, AdminView.tsx, background/index.ts]
tech_stack:
  added: []
  patterns: [preact-signals, tailwind-dark-theme]
key_files:
  created: []
  modified:
    - src/popup/App.tsx
    - src/popup/views/AdminView.tsx
    - src/background/index.ts
  deleted:
    - src/popup/components/ListSelector.tsx
decisions:
  - "SaveStatus in nav shows only Salvo flash; NÃO SALVO badge lives in MensagensView"
  - "Pre-existing background test failure (missing tabs.onActivated mock) is out of scope"
metrics:
  duration: 7min
  completed: "2026-03-18"
  tasks: 2
  files: 4
---

# Phase 7 Plan 03: Dark Shell Wiring + Badge Colors Summary

Dark popup shell wired with Mensagens tab rename, AdminView refreshed with manifest info and confirm dialog, badge colors updated to teal/gray (no yellow), ListSelector dead code deleted.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Rewrite App.tsx dark theme + AdminView refresh | d6000b0 | App.tsx, AdminView.tsx |
| 2 | Badge colors update + delete dead code | 9f53bc4 | background/index.ts, ListSelector.tsx (deleted) |

## Decisions Made

- SaveStatus in nav bar only shows transient "Salvo" flash; the NÃO SALVO indicator is in MensagensView header per CONTEXT spec.
- PasswordGate dark-themed: bg-zinc-700 inputs, gray-400 label text.
- AdminView reset button now wraps chrome.storage.local.clear() in confirm() dialog per spec.

## Deviations from Plan

### Pre-existing Issues (Out of Scope)

`src/background/index.test.ts` was already failing before plan execution (missing `tabs.onActivated` mock in chromeMock). Logged to deferred-items. Not caused by this plan's changes — 65/65 tests pass, 1 pre-existing file failure unchanged.

## Self-Check: PASSED

- App.tsx: FOUND
- AdminView.tsx: FOUND
- background/index.ts: FOUND
- ListSelector.tsx: DELETED (confirmed)
- Commits d6000b0, 9f53bc4: FOUND
