# Phase 2: Storage + Send Engine - Context

**Gathered:** 2026-03-16
**Status:** Ready for planning

<domain>
## Phase Boundary

Storage schema (chrome.storage.local) + automated send loop with timing and selection logic. List/config CRUD UI is Phase 3. This phase delivers the engine that Phase 3's popup will drive.

</domain>

<decisions>
## Implementation Decisions

### START Command & Data Flow

- Popup reads `chrome.storage.local` when it opens — UI initializes from storage
- User edits config in popup → popup writes to storage on save
- Clicking START: popup sends config + active list inline in the START message (uses data already in popup memory)
- Content script receives START with full snapshot — no storage read needed at start time
- Config is locked for the session; changes only apply on next START
- Changes while loop is running: ignored until next START (loop continues with snapshot)

### Storage Schema

- `chrome.storage.local` — not `localStorage` (MV3 requirement)
- State: `running/stopped` persisted in storage (STOR-03)
- Popup reads state on open; if 'running' but content script doesn't respond to PING → popup resets to 'stopped' and clears storage state

### Loop State & Navigation

- `yt-navigate-finish` (SPA navigation): stops the loop — no auto-resume
- User must click START again after navigating within YouTube
- 'running/stopped' state persists between popup close/open

### Debug Mode

- `chrome.storage.local` key (not build-time flag) — toggleable at runtime without recompile
- Activated via DevTools console: `chrome.storage.local.set({ debug: true })`
- Logs when active: each send (message selected, interval calculated, selection mode applied)
- Replaces/extends the `__DEBUG__` build flag from Phase 1

### Loop Failure Handling

- **DOM failure** (input not found, YouTube updated): retry 3 times with short interval; popup shows "tentando novamente" during retries; after 3 failures → stop loop and report error
- **Chat lost** (live ended, chat disabled): polling loop to wait for reconnection (same polling pattern as initial detection)
- **YouTube slow mode / anti-spam**: detect that send was blocked (button disabled or DOM error), pause loop and show "aguardando slow mode" in popup, resume when unblocked

### Claude's Discretion

- Exact retry interval between the 3 DOM failure attempts
- Polling interval when waiting for slow mode to lift
- Storage key naming convention
- Exact discriminated union types added to `messages.ts` (START, STOP, STATUS extensions)

</decisions>

<specifics>
## Specific Ideas

- "Popup shows 'tentando novamente' during retries" — status feedback during failure recovery is explicit requirement, not nice-to-have
- YouTube anti-spam slow mode is a known real-world scenario that must be handled gracefully
- Debug mode must work in production builds (that's why it's runtime storage, not build flag)

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets

- `src/shared/messages.ts`: `ToContent` / `ToPopup` discriminated unions — Phase 2 extends these with `START` (carrying config+list), `STOP`, and new `STATUS` variants (retrying, slow-mode-wait)
- `src/shared/messaging.ts`: `sendToContent`, `broadcastStatus`, `onContentMessage` — send engine uses these directly
- `src/content/index.ts`: `pollForChat` pattern (setTimeout chain) — loop failure recovery reuses same pattern; `yt-navigate-finish` listener already present (stops loop there)
- `src/content/selector.ts` + `sender.ts`: `findAnchorWithIframe`, `insertText`, `submitMessage` — loop calls these per send

### Established Patterns

- setTimeout chain (not setInterval) — locked by REQUIREMENTS and Phase 1 implementation
- `broadcastStatus` to communicate content script state to popup
- Polling with retry via recursive setTimeout — same pattern for loop failure recovery

### Integration Points

- `content/index.ts`: START/STOP message handlers slot into existing `onContentMessage` listener
- `background/index.ts`: already forwards STATUS messages via `onStatusMessage` — may need extension for new status types
- Phase 3 popup will read storage on open and send START/STOP — storage schema defined here must match what Phase 3 expects

</code_context>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-storage-send-engine*
*Context gathered: 2026-03-16*
