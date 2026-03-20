---
phase: 09-analytics-foundation
plan: 02
subsystem: analytics
tags: [ga4, background, storage, manifest]
dependency_graph:
  requires: []
  provides: [ga_client_id lifecycle, tabSessionKey, ANALYTICS_EVENT type, GA4 manifest permissions]
  affects: [src/background/index.ts, src/shared/types.ts, src/shared/messages.ts, manifest.json]
tech_stack:
  added: []
  patterns: [eager-init on install+startup, fire-and-forget async init, tab key cleanup pattern]
key_files:
  created: []
  modified:
    - src/shared/types.ts
    - src/shared/messages.ts
    - src/background/index.ts
    - src/background/index.test.ts
    - manifest.json
decisions:
  - initClientId called on both onInstalled and onStartup to cover fresh install and browser restart
  - tabSessionKey follows same pattern as tabStateKey/tabConfigKey/tabChatKey
  - ANALYTICS_EVENT defined in ToBackground union now so Phase 10 has a typed contract
metrics:
  duration: ~5 min
  completed: 2026-03-20
  tasks_completed: 2
  files_modified: 5
requirements: [ANLX-02, ANLX-03, ANLX-05]
---

# Phase 9 Plan 02: GA4 IDs Background Wiring Summary

GA4 client_id eager init on install/startup with skip-if-exists, tabSessionKey cleanup on tab close, ANALYTICS_EVENT message type, and google-analytics.com host_permissions.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | tabSessionKey + ANALYTICS_EVENT type + manifest permissions | 384eab0 | types.ts, messages.ts, manifest.json |
| 2 | Eager client_id init + session cleanup in background | a2f1da3 | index.ts, index.test.ts |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] ga-config.ts and analytics.ts were untracked on disk**
- **Found during:** Task 1 verification (npx vitest run)
- **Issue:** ga-config.test.ts committed by prior session imported ga-config.ts which was untracked — caused import resolution failure in vitest
- **Fix:** Staged and committed ga-config.ts and analytics.ts (already complete on disk, just not tracked)
- **Files modified:** src/shared/ga-config.ts, src/shared/analytics.ts, src/shared/analytics.test.ts
- **Commit:** 384eab0 (included in Task 1 commit)

## Decisions Made

- `initClientId` uses skip-if-exists check so client_id is stable across restarts
- Both `onInstalled` and `onStartup` call `initClientId` to handle install vs browser-restart scenarios
- `ANALYTICS_EVENT` type added to `ToBackground` union now (Phase 10 contract)

## Self-Check: PASSED

- src/shared/types.ts — tabSessionKey present
- src/shared/messages.ts — ANALYTICS_EVENT present
- src/background/index.ts — initClientId, ga_client_id, crypto.randomUUID, onInstalled, onStartup, tabSessionKey in removeTabStorageKeys
- manifest.json — google-analytics.com in host_permissions
- All 90 tests pass (npx vitest run)
- Commits 384eab0 and a2f1da3 exist
