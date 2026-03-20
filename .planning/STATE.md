---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: Not started
stopped_at: Completed 10-02-PLAN.md
last_updated: "2026-03-20T20:27:18.275Z"
last_activity: 2026-03-20 — Roadmap created for v1.1 GA (phases 9-10)
progress:
  total_phases: 10
  completed_phases: 10
  total_plans: 21
  completed_plans: 21
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-13)

**UI Language:** PT-BR — todo texto visível ao usuário deve estar em Português (Brasil).

**Core value:** Comentários chegam na live de forma automática, com timing variável e seleção configurável, sem o usuário precisar fazer nada após iniciar.
**Current focus:** Phase 9 — Analytics Foundation

## Current Position

Phase: 9 — Analytics Foundation
Plan: —
Status: Not started
Last activity: 2026-03-20 — Roadmap created for v1.1 GA (phases 9-10)

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: -
- Total execution time: -

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
| Phase 01-scaffold-dom P00 | 2 | 2 tasks | 5 files |
| Phase 01-scaffold-dom P01 | 3 | 2 tasks | 11 files |
| Phase 01-scaffold-dom P02 | 3 | 2 tasks | 8 files |
| Phase 02-storage-send-engine P01 | 525781 | 2 tasks | 4 files |
| Phase 02-storage-send-engine P02 | 10 | 2 tasks | 3 files |
| Phase 03-popup-ui-controls P01 | 2 | 2 tasks | 2 files |
| Phase 03-popup-ui-controls P02 | 8 | 2 tasks | 3 files |
| Phase 04-multi-tab-state-popup-sync P01 | 3 | 2 tasks | 6 files |
| Phase 04-multi-tab-state-popup-sync P02 | 187 | 2 tasks | 4 files |
| Phase 04-multi-tab-state-popup-sync P02 | 649 | 3 tasks | 4 files |
| Phase 05-keyboard-shortcut P01 | 1 | 1 tasks | 1 files |
| Phase 05-keyboard-shortcut P01 | 20 | 2 tasks | 2 files |
| Phase 06-visual-refactor P02 | 8 | 1 tasks | 14 files |
| Phase 06-visual-refactor P01 | 10 | 2 tasks | 7 files |
| Phase 07-ui-redesign P02 | 525563 | 2 tasks | 4 files |
| Phase 07-ui-redesign P03 | 7 | 2 tasks | 4 files |
| Phase 08-tech-debt-cleanup P01 | 7 | 2 tasks | 4 files |
| Phase 09-analytics-foundation P01 | 64 | 1 tasks | 4 files |
| Phase 09-analytics-foundation P02 | 5 | 2 tasks | 5 files |
| Phase 10-analytics-events-adminview P01 | 8 | 2 tasks | 5 files |
| Phase 10-analytics-events-adminview P02 | 8 | 1 tasks | 2 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Init]: Stack: TypeScript + Preact + Tailwind + Vite + vite-plugin-web-extension
- [Init]: Loop lives in content script (not service worker) — MV3 30s termination constraint
- [Init]: YouTube DOM interaction is highest-risk item — validate before building everything else
- [Phase 01-scaffold-dom]: Separate vitest.config.ts from vite.config.ts to avoid coupling before vite config exists
- [Phase 01-scaffold-dom]: TDD stub-first: it.todo() per behavior so vitest exits 0 before implementation
- [Phase 01-scaffold-dom]: Tailwind v4 — no config file, CSS uses @import tailwindcss
- [Phase 01-scaffold-dom]: vite.config.ts uses ESM fileURLToPath __dirname shim
- [Phase 01-scaffold-dom]: content/index.ts intentionally absent until plan 02
- [Phase 01-scaffold-dom]: vite root set to src/ for vite-plugin-web-extension path resolution
- [Phase 01-scaffold-dom]: manifest default_icon must be object not string (MV3 schema)
- [Phase 01-scaffold-dom]: document.execCommand absent in JSDOM — use vi.fn() assignment not vi.spyOn
- [Phase 02-storage-send-engine]: chrome.runtime mock needs lastError: undefined for callback-style storage tests
- [Phase 02-storage-send-engine]: StartPayload duplicates mode from config for explicit loop handler access
- [Phase 02-storage-send-engine]: retryCount <= 3 threshold: 3 retrying broadcasts before error on 4th DOM failure
- [Phase 02-storage-send-engine]: LoopCallbacks injection keeps loop.ts pure/testable without DOM module deps
- [Phase 02-storage-send-engine]: debugEnabled runtime flag replaces __DEBUG__ compile-time constant
- [Phase 03-popup-ui-controls]: loaded flag guard: effect() skips setStorageKey writes until loadFromStorage() completes
- [Phase 03-popup-ui-controls]: importList regenerates all UUIDs to avoid id collisions
- [Phase 03-popup-ui-controls]: chatStatus maps slow-mode-wait to active (chat is active but throttled)
- [Phase 03-popup-ui-controls]: exportList returns string; Blob download in ListsView component
- [Phase 03-popup-ui-controls]: FileReader IO in component; importList receives string only
- [v1.1 roadmap]: State keyed by tab ID in storage (tab_state_${tabId}, tab_config_${tabId}); listas permanecem globais
- [v1.1 roadmap]: TAB and SYNC requirements grouped in Phase 4 — tightly coupled (same storage refactor)
- [v1.1 roadmap]: SHORT requirements isolated in Phase 5 — independent chrome.commands feature
- [Phase 04-multi-tab-state-popup-sync]: StorageSchema trimmed to lists+debug only; config/runState become per-tab dynamic keys
- [Phase 04-multi-tab-state-popup-sync]: Dynamic tab storage helpers use string keys (not keyof StorageSchema) for tab_state_N patterns
- [Phase 04-multi-tab-state-popup-sync]: vi.doMock + vi.resetModules for content script test isolation (vi.mock hoists)
- [Phase 04-multi-tab-state-popup-sync]: activeTabId exported as mutable let for synchronous key construction, not signal
- [Phase 04-multi-tab-state-popup-sync]: vi.doMock + vi.resetModules for content script test isolation (vi.mock hoists)
- [Phase 04-multi-tab-state-popup-sync]: activeTabId exported as mutable let for synchronous key construction, not signal
- [Phase 05-keyboard-shortcut]: Shortcut formatting inlined in useEffect — no helper fn needed given single call site
- [Phase 05-keyboard-shortcut]: Shortcut changed from Ctrl+Shift+Y to Alt+Shift+S (Mac: Command+Shift+S) to avoid Bitwarden conflict
- [Phase 06-visual-refactor]: baseBitmapCache stores raw unsized ImageBitmap; resize per call via createImageBitmap options
- [Phase 06-visual-refactor]: Non-YouTube tabs use chrome.action.setIcon path (no canvas) for plain icon
- [Phase 06-visual-refactor]: Color mapping follows UI-SPEC: running=yellow, ready=green, error=red (inverted from old code)
- [Phase 06-visual-refactor]: Tailwind v4 @theme in index.css for color tokens — secondary=#5cbcae, tertiary=#eb894f
- [Phase 07-ui-redesign]: MensagensView collapses/expands only — active list selection stays in ControlView chips
- [Phase 07-ui-redesign]: Import sets lists.value directly with regenerated UUIDs
- [Phase 07-ui-redesign]: SaveStatus in nav shows only Salvo flash; NÃO SALVO badge lives in MensagensView per CONTEXT
- [Phase 08-tech-debt-cleanup]: pollForSlowModeEnd resolves then scheduleNextSend fires (1000ms delay) — slow mode test must advance POLL+interval ms to see send
- [v1.1 GA roadmap]: All GA4 outbound exclusively in background service worker — content script sends ANALYTICS_EVENT message, never fetch()
- [v1.1 GA roadmap]: ANLX-01 is hardcoded ga-config.ts; ANLX-02/03 are ID persistence; ANLX-04/05 are architecture + manifest — all grouped in Phase 9
- [v1.1 GA roadmap]: Four events (ANLX-06..09) + AdminView credential UI (implicit in ANLX-01 per PROJECT.md) grouped in Phase 10
- [Phase 09-analytics-foundation]: engagement_time_msec fixed at 100ms per event
- [Phase 09-analytics-foundation]: analytics.ts zero imports — purity contract (ANLX-04)
- [Phase 09-analytics-foundation]: initClientId on onInstalled+onStartup ensures client_id persists across install/restart
- [Phase 09-analytics-foundation]: ANALYTICS_EVENT added to ToBackground now for Phase 10 typed contract
- [Phase 10-analytics-events-adminview]: onMessageSent index: sequential uses (seqIndex-1+len)%len; random uses indexOf(msg)
- [Phase 10-analytics-events-adminview]: ANALYTICS_EVENT handler: fire-and-forget, guards on clientId, ensureSessionId lazy-creates per tab
- [Phase 10-analytics-events-adminview]: Tab-close pimb_session_stop: best-effort (duration_ms=0), Promise.all then finally for cleanup ordering
- [Phase 10-analytics-events-adminview]: sendAnalytics calls sendMessage without callback (fire-and-forget); test mock updated to optional cb

### Roadmap Evolution

- Phase 6 added: Visual Refactor (shadcn UI, color palette, favicon status indicators)
- Phase 7 added: UI Redesign (complete visual overhaul with mockup reference)
- Phase 9 added: Analytics Foundation (GA4 module, IDs, routing, manifest)
- Phase 10 added: Analytics Events + AdminView (four GA4 events, credential UI)

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 1]: execCommand('insertText') deprecation — functional as of mid-2025, verify at implementation time; have InputEvent fallback ready
- [Phase 1]: YouTube DOM selectors need runtime validation against a live stream before committing
- [Phase 9]: session_id format ambiguity (string vs number) — validate via GA4 DebugView at implementation time
- [Phase 10]: DebugView endpoint must not appear in production code paths — use chrome.management.getSelf().installType at runtime

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 1 | Fix unsaved trigger, single-row layout, list chips + admin tab | 2026-03-17 | 1482721 | [1-o-status-de-n-o-salvo-est-sendo-triggado](./quick/1-o-status-de-n-o-salvo-est-sendo-triggado/) |
| 260319-119 | Footer with GitHub link (bfbechlin) visible on all popup tabs | 2026-03-19 | c139bb6 | [260319-119-footer-com-link-para-github-bfbechlin-em](./quick/260319-119-footer-com-link-para-github-bfbechlin-em/) |
| 260319-247 | npm run package:zip — build + zip dist + guia.pdf into pimbalizador.zip | 2026-03-19 | 2d69e17 | [260319-247-script-para-zipar-extensao-publicada](./quick/260319-247-script-para-zipar-extensao-publicada/) |
| 260319-2uk | Add "Pimbalizador" label on left side of footer | 2026-03-19 | 00c3d17 | [260319-2uk-adicionar-pimbalizador-no-lado-esquerdo-](./quick/260319-2uk-adicionar-pimbalizador-no-lado-esquerdo-/) |
| 260319-317 | Disable start button when chatStatus !== active | 2026-03-19 | 8167c32 | [260319-317-bloquear-botao-ativar-para-estados-nao-a](./quick/260319-317-bloquear-botao-ativar-para-estados-nao-a/) |
| 260319-3cw | Rename 8 screenshots + create docs/guia.md (PT-BR user guide) | 2026-03-19 | 4c17ecd | [260319-3cw-criar-guia-md-em-docs-com-instalacao-e-s](./quick/260319-3cw-criar-guia-md-em-docs-com-instalacao-e-s/) |

## Session Continuity

Last session: 2026-03-20T20:25:07.406Z
Stopped at: Completed 10-02-PLAN.md
Resume file: None
