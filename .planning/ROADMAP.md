# Roadmap: Pimbalizador

## Overview

Three phases deliver the full v1.0 product. Phase 1 proves the extension loads and the YouTube DOM can be driven — the highest-risk unknown. Phase 2 wires storage and the send engine on top of that proven foundation. Phase 3 builds the complete popup UI that users interact with. At the end of Phase 3, the product is fully functional.

v1.1 adds two phases: Phase 4 refactors state to be keyed by tab ID and fixes popup sync, enabling true multi-tab operation. Phase 5 adds keyboard shortcut control, completing the milestone.

v1.1 GA adds two phases: Phase 9 builds the analytics infrastructure (module, IDs, routing, manifest). Phase 10 wires all four GA4 events and the AdminView credential UI.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Scaffold + DOM** - Working extension skeleton with proven YouTube chat interaction (completed 2026-03-14)
- [x] **Phase 2: Storage + Send Engine** - Typed storage schema and automated send loop (completed 2026-03-16)
- [x] **Phase 3: Popup UI + Controls** - Complete user-facing popup with list management and controls (completed 2026-03-17)
- [x] **Phase 4: Multi-Tab State + Popup Sync** - State keyed by tab ID; popup reads real state on open (completed 2026-03-18)
- [x] **Phase 5: Keyboard Shortcut** - Start/stop via chrome.commands, works with popup closed (completed 2026-03-18)
- [x] **Phase 6: Visual Refactor** - New color palette + runtime favicon badge via OffscreenCanvas
- [x] **Phase 7: UI Redesign** - Complete dark-theme visual overhaul matching mockup
- [x] **Phase 8: Tech Debt Cleanup** - Loop test coverage, debug toggle fix, preview ungating
- [x] **Phase 9: Analytics Foundation** - GA4 module, IDs, routing architecture, manifest permissions (completed 2026-03-20)
- [ ] **Phase 10: Analytics Events + AdminView** - All four GA4 events wired; credential UI in AdminView

## Phase Details

### Phase 1: Scaffold + DOM
**Goal**: Extension loads in Chrome and can send a message to YouTube Live chat
**Depends on**: Nothing (first phase)
**Requirements**: SCAF-01, SCAF-02, SCAF-03, DOM-01, DOM-02, DOM-03
**Success Criteria** (what must be TRUE):
  1. Extension installs without errors and popup renders when clicking the toolbar icon
  2. Content script injects into a YouTube Live tab (verified in DevTools)
  3. A hardcoded test message can be inserted into the chat input and submitted
  4. When not on a YouTube Live page, content script detects the absence of chat and reports it
**Plans**: 3 plans

Plans:
- [x] 01-00-PLAN.md — Vitest scaffold + test stubs (selector, sender, index)
- [x] 01-01-PLAN.md — MV3 manifest + build pipeline (Vite, vite-plugin-web-extension, popup skeleton, background, shared types)
- [x] 01-02-PLAN.md — YouTube DOM modules (selector.ts, sender.ts, content/index.ts) + test implementations

### Phase 2: Storage + Send Engine
**Goal**: Automated message sending loop runs with correct timing and selection logic
**Depends on**: Phase 1
**Requirements**: STOR-01, STOR-02, STOR-03, LOOP-01, LOOP-02, LOOP-03, LOOP-04, LOOP-05, CTRL-01, CTRL-02
**Success Criteria** (what must be TRUE):
  1. Lists and config saved to chrome.storage.local persist across popup close/open
  2. Content script send loop starts on START command and stops on STOP command
  3. Messages are selected in the configured mode (sequential, random, weighted) with correct distribution
  4. Timing between sends respects msgs/min setting and applies random variance
**Plans**: 2 plans

Plans:
- [x] 02-01-PLAN.md — Storage schema + shared types (StorageSchema, message union extensions, typed wrappers)
- [x] 02-02-PLAN.md — Send loop + message passing (setTimeout chain, selection algorithms, failure recovery, START/STOP wiring)

### Phase 3: Popup UI + Controls
**Goal**: Users can manage lists, configure settings, and control sending entirely through the popup
**Depends on**: Phase 2
**Requirements**: LIST-01, LIST-02, LIST-03, LIST-04, LIST-05, LIST-06, LIST-07, LIST-08, LIST-09, CONF-01, CONF-02, CONF-03, CONF-04, CONF-05, CTRL-03, CTRL-04, CTRL-05, CTRL-06, CTRL-07
**Success Criteria** (what must be TRUE):
  1. User can create, rename, delete named lists and add/edit/remove/reorder messages within them
  2. User can configure msgs/min, variance %, selection mode, per-message weights, and active list
  3. User can start/stop sending via popup toggle or keyboard shortcut; popup shows running/stopped status
  4. Popup shows chat connection status and warns when rate exceeds safe threshold
  5. User can export a list as JSON and import a list from a JSON file
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — State layer: signals, all list/config mutations, computed values, storage sync + unit tests
- [x] 03-02-PLAN.md — Lists UI: ListsView, MessageRow, ListSelector (CRUD, reorder, import/export)
- [x] 03-03-PLAN.md — Config + Controls UI: ConfigView, ControlView, App.tsx routing, manifest commands, background handler + UAT

### Phase 4: Multi-Tab State + Popup Sync
**Goal**: Each YouTube Live tab has independent state; popup always reflects real state of the active tab
**Depends on**: Phase 3
**Requirements**: TAB-01, TAB-02, TAB-03, TAB-04, TAB-05, SYNC-01, SYNC-02, SYNC-03
**Success Criteria** (what must be TRUE):
  1. Two YouTube Live tabs can run loops simultaneously with different configs without interfering
  2. Closing a tab removes its state from storage (no stale keys accumulate)
  3. Opening popup on a running tab shows "running"; opening on a stopped tab shows "stopped"
  4. Popup chat status reflects the real DOM state of the active tab without requiring a manual refresh
  5. Lists remain shared across all tabs (not duplicated per tab)
**Plans**: 2 plans

Plans:
- [x] 04-01-PLAN.md — Shared types + storage helpers + background refactor (GET_TAB_ID, onRemoved cleanup, per-tab icon)
- [x] 04-02-PLAN.md — Content script per-tab writes + popup per-tab reads/sync + UAT

### Phase 5: Keyboard Shortcut
**Goal**: User can toggle sending on the active tab without opening the popup
**Depends on**: Phase 4
**Requirements**: SHORT-01, SHORT-02
**Success Criteria** (what must be TRUE):
  1. Pressing the configured shortcut on a YouTube Live tab toggles sending on/off
  2. Shortcut works when popup is closed (loop starts or stops with no popup open)
**Plans**: 1 plan

Plans:
- [ ] 05-01-PLAN.md — Shortcut hint in ControlView (chrome.commands.getAll, platform-formatted label)

### Phase 6: Visual Refactor

**Goal:** Apply new color palette + runtime favicon badge compositing for a cohesive visual identity
**Requirements**: VIS-01, VIS-02, VIS-03
**Depends on:** Phase 5
**Success Criteria** (what must be TRUE):
  1. All popup components use secondary/tertiary/highlight palette instead of blue-*
  2. Favicon shows colored dot badge (yellow=running, green=ready, red=error) via OffscreenCanvas
  3. Non-YouTube tabs show plain icon with no badge
  4. Only icon.ico and icon.png remain in public/icons/
**Plans:** 2/2 plans complete

Plans:
- [ ] 06-01-PLAN.md — Tailwind v4 @theme palette + popup component color refactor
- [ ] 06-02-PLAN.md — OffscreenCanvas favicon badge compositing + manifest + icon cleanup

### Phase 7: UI Redesign

**Goal:** Complete visual overhaul of all popup tabs to match mockup — dark theme, status avatar, stepper inputs, custom dropdown, collapsible lists, export/import, badge color update
**Requirements**: UI-01, UI-02, UI-03, UI-04, UI-05, UI-06
**Depends on:** Phase 6
**Success Criteria** (what must be TRUE):
  1. ControlView matches mockup: status avatar, stepper inputs, custom mode dropdown, full-width CTA
  2. MensagensView has collapsible lists, export/import JSON, dark theme
  3. Popup uses dark zinc-900 background with updated tab nav
  4. AdminView shows app info from manifest, debug toggle, reset with confirmation
  5. Badge icon uses #5cbcae for running (no yellow), gray for stopped, red for error
  6. No dead code: ConfigView.tsx, ListSelector.tsx, ListsView.tsx deleted
**Plans:** 3/3 plans complete

Plans:
- [ ] 07-01-PLAN.md — ControlView rewrite + StepperInput, ModeDropdown, StatusAvatar components + delete ConfigView
- [ ] 07-02-PLAN.md — MensagensView (rename ListsView) + MessageRow dark theme + export/import JSON
- [ ] 07-03-PLAN.md — App.tsx dark theme + tab rename + AdminView refresh + badge colors + dead code cleanup

### Phase 8: Tech Debt Cleanup
**Goal:** Close functional gaps identified by v1.0 audit — missing test coverage, broken debug toggle, and next-message preview visible in stopped state
**Depends on:** Phase 7
**Gap Closure:** Closes gaps from v1.0-MILESTONE-AUDIT.md
**Requirements**: LOOP-02, LOOP-05, CTRL-05
**Success Criteria** (what must be TRUE):
  1. Slow mode detection and sequential seqIndex reset have test coverage in loop.test.ts
  2. Admin debug toggle writes to chrome.storage.local so content script receives it
  3. Next message preview (CTRL-05) is visible when bot is stopped (not only while running)
  4. StatusAvatar dead code removed
**Plans:** 1/1 plans complete

Plans:
- [ ] 08-01-PLAN.md — Loop test coverage (slow mode + seqIndex reset), debug toggle storage fix, preview ungating, StatusAvatar cleanup

### Phase 9: Analytics Foundation
**Goal**: GA4 plumbing exists — module built and tested, IDs persisted, all GA4 calls routed through background, manifest permits the network
**Depends on**: Phase 8
**Requirements**: ANLX-01, ANLX-02, ANLX-03, ANLX-04, ANLX-05
**Success Criteria** (what must be TRUE):
  1. Extension loads with `host_permissions` for google-analytics.com and no manifest validation errors
  2. `client_id` is generated once and survives extension restarts (same value on repeated opens)
  3. `session_id` is generated per session per tab and persists across service worker restarts mid-session
  4. Content script never calls `fetch()` to google-analytics.com — all GA4 outbound goes through background
  5. `analytics.ts` pure module passes Vitest unit tests with mocked fetch
**Plans**: 2 plans

Plans:
- [ ] 09-01-PLAN.md — Pure GA4 analytics module + ga-config (ANLX-01, ANLX-04)
- [ ] 09-02-PLAN.md — Background client_id init, session cleanup, manifest permissions (ANLX-02, ANLX-03, ANLX-05)

### Phase 10: Analytics Events + AdminView
**Goal**: All four GA4 events fire at the right moments and the user can configure credentials in AdminView
**Depends on**: Phase 9
**Requirements**: ANLX-06, ANLX-07, ANLX-08, ANLX-09
**Success Criteria** (what must be TRUE):
  1. Starting a session fires `pimb_session_start` with correct config params visible in GA4 DebugView
  2. Stopping a session (popup, shortcut, or tab close) fires `pimb_session_stop` with `duration_ms` and `messages_sent_count`
  3. Each successful message send fires `pimb_message_sent` with `message_text` truncated to 96 chars
  4. A loop failure fires `pimb_error` with the correct `error_type` value from the enum
**Plans**: 2 plans

Plans:
- [ ] 09-01-PLAN.md — Pure GA4 analytics module + ga-config (ANLX-01, ANLX-04)
- [ ] 09-02-PLAN.md — Background client_id init, session cleanup, manifest permissions (ANLX-02, ANLX-03, ANLX-05)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Scaffold + DOM | 3/3 | Complete | 2026-03-14 |
| 2. Storage + Send Engine | 2/2 | Complete | 2026-03-16 |
| 3. Popup UI + Controls | 3/3 | Complete | 2026-03-17 |
| 4. Multi-Tab State + Popup Sync | 2/2 | Complete   | 2026-03-18 |
| 5. Keyboard Shortcut | 1/1 | Complete   | 2026-03-18 |
| 6. Visual Refactor | 2/2 | Complete | 2026-03-19 |
| 7. UI Redesign | 3/3 | Complete | 2026-03-19 |
| 8. Tech Debt Cleanup | 1/1 | Complete | 2026-03-20 |
| 9. Analytics Foundation | 2/2 | Complete   | 2026-03-20 |
| 10. Analytics Events + AdminView | 0/? | Not started | - |
