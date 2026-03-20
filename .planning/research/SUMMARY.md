# Project Research Summary

**Project:** Pimbalizador — Chrome Extension MV3, YouTube Live chat automation
**Domain:** Browser extension with GA4 Measurement Protocol analytics integration
**Researched:** 2026-03-20
**Confidence:** HIGH

## Executive Summary

Pimbalizador is a YouTube Live chat automation Chrome Extension built on MV3. The v1.1 milestone adds GA4 Measurement Protocol analytics. The extension already has a working 3-layer architecture (popup → content script → background service worker) and all infrastructure required for GA4 is present: `fetch()` in service workers, `crypto.randomUUID()`, and `chrome.storage.local`. No new npm dependencies are needed — GA4 integration is purely additive: a new `src/shared/analytics.ts` module, message routing additions, manifest `host_permissions` update, and UI fields in AdminView.

The recommended approach is to centralize all GA4 outbound calls in the background service worker. The content script must NOT call `fetch()` to google-analytics.com directly — YouTube's page CSP blocks it silently with no error. The content script sends an `ANALYTICS_EVENT` message to the background, which owns the actual fetch. Session state (`client_id`, `session_id`, session start timestamp) must be persisted to `chrome.storage.local` immediately, not held in service worker module scope — the worker can be killed at any time.

The critical risks are all silent failures: missing `host_permissions` produces zero GA4 data with no error; using a reserved event name like `session_start` (instead of `pimb_session_start`) causes silent drops; leaving the debug endpoint in production code means zero data is ever stored. All three risks are detectable only via the GA4 DebugView validation endpoint during development — making DebugView testing mandatory before release.

## Key Findings

### Recommended Stack

The existing stack (TypeScript, Vite + vite-plugin-web-extension, Preact + signals, Tailwind, chrome.storage.local, Vitest) requires no changes for GA4. The integration adds zero new npm dependencies. GA4 uses a raw `fetch()` POST — no SDK, no library. `crypto.randomUUID()` handles `client_id` generation natively in MV3 service workers.

**Core technologies:**
- Chrome Extension MV3: runtime contract — required, non-negotiable
- TypeScript ~5.4: catches message shape mismatches at compile time — critical for popup↔content↔background comms
- Vite + vite-plugin-web-extension: multi-entry bundling for popup/content/background — simpler than webpack
- Preact ~10.x + signals: popup UI — 3KB vs React's 45KB, identical API
- chrome.storage.local: persists `client_id`, `session_id`, `session_start_time`, `ga_measurement_id`, `ga_api_secret` — no per-item quota issue
- fetch() (native): GA4 Measurement Protocol POSTs from service worker — no library needed
- Vitest: unit tests for pure analytics module with mocked fetch

### Expected Features

**Must have (table stakes — GA4 useless without these):**
- `client_id` generated once via `crypto.randomUUID()`, persisted in `chrome.storage.local` permanently
- `session_id` (Unix ms timestamp at session start), stored in `chrome.storage.local` as `tab_session_start_N`
- `engagement_time_msec` in every event params — required for Realtime and engagement reports
- `pimb_session_start` event with config snapshot (msgs_per_min, variance_pct, mode, list)
- `pimb_session_stop` event with `duration_ms` and `messages_sent_count`
- `pimb_message_sent` event with `message_text` (truncated to 96 chars), `session_id`, `mode`
- `pimb_error` event with `error_type` enum
- AdminView fields for `measurement_id` + `api_secret` saved to chrome.storage.local
- `host_permissions` for `https://www.google-analytics.com/*` in manifest.json

**Should have (differentiators):**
- Validation against debug endpoint (`/debug/mp/collect`) before saving credentials in AdminView
- `message_index` param on `pimb_message_sent` for sequential mode analysis
- `selection_mode` and `active_list_name` on `pimb_session_start`
- Runtime endpoint selection (`installType === 'development'` → debug endpoint)
- Warning in AdminView that `api_secret` is stored in plaintext in local storage

**Defer (v2+):**
- `pimb_config_saved` event — session_start already captures config at run time; low signal
- Batching `pimb_message_sent` events — current automation rates don't justify the complexity

### Architecture Approach

GA4 integrates as a pure-function module (`src/shared/analytics.ts`) imported by the background service worker. The background already coordinates all state transitions (START/STOP, tab close) making it the natural single point for analytics. Content script sends `ANALYTICS_EVENT` messages to background; background owns all outbound network. This isolates the content script from network concerns and avoids YouTube page CSP interference.

**Major components:**
1. `src/shared/analytics.ts` (NEW) — pure functions: `buildPayload()`, `sendEvent()`, `generateClientId()`; no Chrome API imports; fully unit-testable in Vitest
2. `src/background/index.ts` (MODIFIED) — init `client_id` on startup; handle `ANALYTICS_EVENT` messages; fire start/stop/error events on existing state transitions; own all GA4 `fetch()` calls
3. `src/content/index.ts` (MODIFIED) — send `ANALYTICS_EVENT` message after successful loop iteration and on error path; never calls fetch directly
4. `src/popup/views/AdminView.tsx` (MODIFIED) — add `measurement_id` + `api_secret` fields with optional DebugView validation
5. `src/shared/types.ts` + `src/shared/messages.ts` (MODIFIED) — add `GaConfig` to `StorageSchema`, add `ANALYTICS_EVENT` to message union

**Build order:** types.ts → messages.ts → analytics.ts → background → content → AdminView → manifest

### Critical Pitfalls

1. **Content script fetch blocked by YouTube CSP** — all GA4 calls must go through service worker via `chrome.runtime.sendMessage`; never call `fetch('google-analytics.com')` from content script
2. **Missing `host_permissions` for google-analytics.com causes silent failure** — add to manifest before writing any GA4 code; `TypeError: Failed to fetch` (no HTTP status) is the detection signal
3. **Debug endpoint left in production** — use `chrome.management.getSelf().installType` at runtime to select endpoint; never hardcode debug URL in a production code path
4. **Service worker termination loses session state** — persist `session_id`, `session_start_time`, `client_id` to `chrome.storage.local` immediately; read from storage in every handler, not module variables
5. **Reserved GA4 event names silently dropped** — prefix all custom events with `pimb_` (e.g., `pimb_session_start`, not `session_start`); validate each new name via debug endpoint

## Implications for Roadmap

Based on research, the v1.1 GA4 milestone has clear dependencies that dictate a single implementation phase with ordered build steps. All phases have standard, well-documented patterns — no phase requires external research.

### Phase 1: Foundation — Manifest + Types + Analytics Module

**Rationale:** `host_permissions` and type definitions are prerequisites for everything else. The pure analytics module can be built and tested in isolation before any wiring. Doing this first ensures unit test coverage exists before integration.
**Delivers:** `host_permissions` in manifest; `GaConfig` in `StorageSchema`; `ANALYTICS_EVENT` in message union; `analytics.ts` pure module with Vitest tests
**Addresses:** `client_id` persistence, `buildPayload()`, `sendEvent()` functions
**Avoids:** GA Pitfall 2 (missing host_permissions), GA Pitfall 6 (reserved event names caught at design time)

### Phase 2: Background Wiring

**Rationale:** Background owns all GA4 outbound calls. Once the analytics module exists, wiring start/stop events to existing state transitions is low-risk additive work. `client_id` lazy-init happens here.
**Delivers:** `client_id` init on background startup; `ANALYTICS_EVENT` handler; `pimb_session_start` and `pimb_session_stop` fired on existing state transitions; `tab_session_start_N` persisted to storage
**Avoids:** GA Pitfall 4 (SW terminates, loses session state), GA Pitfall 5 (client_id regenerated on restart)

### Phase 3: Content Script Wiring

**Rationale:** Content script changes are isolated to sending messages — no network I/O, no storage. Depends on background handler existing. Straightforward once message type is defined.
**Delivers:** `pimb_message_sent` sent after each successful loop iteration; `pimb_error` sent on error path
**Avoids:** GA Pitfall 1 (content script fetch blocked by YouTube CSP) — by design, content script never calls fetch

### Phase 4: AdminView + Credential Validation

**Rationale:** User-facing credential configuration. Depends on storage keys being defined (Phase 1) and background reading them (Phase 2). Validation endpoint call is a differentiator — add after core flow works.
**Delivers:** `measurement_id` + `api_secret` fields in AdminView; storage read/write; optional DebugView validation call; plaintext storage warning
**Avoids:** GA Pitfall 3 (debug endpoint in production), GA Pitfall 9 (measurement_id in POST body instead of query param)

### Phase Ordering Rationale

- Analytics module first ensures unit tests exist before integration, catching event naming/payload issues early
- Background before content script — content script sends messages, background must receive them first
- AdminView last — credentials are optional (analytics disabled when absent), allowing phases 1-3 to be tested with hardcoded dev credentials
- DebugView validation at the end of Phase 4 serves as the final acceptance test for the entire integration

### Research Flags

Phases with well-documented patterns (skip research-phase):
- **All phases:** GA4 Measurement Protocol is fully documented via official Google docs. MV3 service worker patterns are stable and well-understood. No phase requires deeper external research.

Phases requiring validation during implementation (not research, but manual testing):
- **Phase 2:** Verify session state survives service worker restart — let Chrome idle 2+ min mid-session, confirm session_id and duration remain consistent in DebugView
- **Phase 4:** Validate every event name via debug endpoint before closing milestone; confirm `session_id` attribution in standard GA4 reports (not just DebugView)

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Official Chrome docs + official GA4 docs; no external library needed confirmed by Chrome's own GA4 extension tutorial |
| Features | HIGH | GA4 Measurement Protocol limits/requirements from official Google docs; event schema from official reference |
| Architecture | HIGH | Based on existing codebase inspection + official MV3 service worker docs; routing pattern confirmed by Chrome docs |
| Pitfalls | HIGH (MV3) / MEDIUM (GA4) | MV3 pitfalls: official docs, stable since 2023. GA4 pitfalls: some sourced from community (Simo Ahava), corroborated by official docs |

**Overall confidence:** HIGH

### Gaps to Address

- **GA4 `session_id` format:** official docs are ambiguous on string vs number type; Simo Ahava recommends Unix timestamp in seconds as string — validate via DebugView to confirm correct session attribution in reports
- **YouTube DOM selector stability (pre-existing):** `execCommand('insertText')` is deprecated per W3C but functional in Chrome as of mid-2025 — verify at implementation time; not a GA4 concern but affects overall extension stability
- **`yt-navigate-finish` event (pre-existing):** community-documented, not official YouTube API — validate in testing; fallback is `chrome.webNavigation` tab URL change detection

## Sources

### Primary (HIGH confidence)
- [Use Google Analytics 4 — Chrome Extensions](https://developer.chrome.com/docs/extensions/how-to/integrate/google-analytics-4) — client_id strategy, SW routing, host_permissions
- [GA4 Measurement Protocol Reference](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference) — payload schema, reserved names, limits
- [GA4 Measurement Protocol Sending Events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events) — engagement_time_msec + session_id for Realtime
- [GA4 Validating Events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/validating-events) — debug endpoint behavior
- [GA4 Event Collection Limits](https://support.google.com/analytics/answer/9267744) — 25 events/request, 25 params/event, 8192 byte limit, 100-char value limit
- [GA4 Event Naming Rules](https://support.google.com/analytics/answer/13316687) — reserved prefixes, character limits
- [Declare Permissions — Chrome Extensions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) — host_permissions requirement
- [MV3 Service Worker Lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) — termination behavior

### Secondary (MEDIUM confidence)
- [Session Attribution With GA4 Measurement Protocol — Simo Ahava](https://www.simoahava.com/analytics/session-attribution-with-ga4-measurement-protocol/) — session_id strategy, engagement_time_msec semantics
- [DebugView With GA4 Measurement Protocol — Simo Ahava](https://www.simoahava.com/analytics/debugview-with-ga4-measurement-protocol/) — debug endpoint validation workflow
- [GA4 + MV3 — chromium-extensions group](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/qe_vHkOtwkQ) — CSP interference from content script context

### Tertiary (LOW confidence)
- Community article on MV3 CSP resolution — corroborated by official docs; use official docs as authoritative source

---
*Research completed: 2026-03-20*
*Ready for roadmap: yes*
