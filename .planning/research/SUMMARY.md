# Project Research Summary

**Project:** Pimbalizador — YouTube Live Chat Automator Chrome Extension
**Domain:** Chrome Extension MV3, browser automation, DOM interaction
**Researched:** 2026-03-13
**Confidence:** MEDIUM (MV3 APIs HIGH; YouTube DOM MEDIUM — fragile by nature)

## Executive Summary

Pimbalizador is a Chrome Extension MV3 that automates sending messages to YouTube Live chat. Experts build this class of extension with a strict separation: the popup owns UI and config; the content script owns the loop and DOM interaction; chrome.storage.local is the single source of truth. No backend, no service worker loop. The critical constraint is that MV3 service workers terminate after ~30s of inactivity — any scheduling loop placed there will silently die. The loop must live in the content script, tied to the YouTube tab's lifetime.

The recommended stack is: TypeScript + Preact + Tailwind in the popup, Vite + vite-plugin-web-extension for bundling, and raw chrome.* APIs for storage and messaging. No library abstractions are needed — the Chrome API surface is small and well-typed. The YouTube DOM interaction is the highest-risk component: chat uses a React/Polymer contenteditable div that rejects direct value assignment and must be driven via `execCommand` or synthetic InputEvents. Selectors break without notice on YouTube deployments.

The main risks are YouTube DOM fragility (selectors breaking on updates) and the MV3 service worker trap. Both are well-understood and preventable: isolate DOM selectors in one module, test DOM interaction before building everything on top of it, and never put the interval in the service worker. Rate limiting is a user-risk concern — the popup must warn when msgs/min exceeds safe thresholds.

## Key Findings

### Recommended Stack

TypeScript throughout, Preact (3KB vs React's 45KB) for popup UI, Tailwind v3 for styling, Vite with `vite-plugin-web-extension` for multi-entry bundling. `@crxjs/vite-plugin` is rejected — it has been in unstable beta for too long. All scheduling uses `setTimeout` chains in the content script (not `setInterval`, not `chrome.alarms` — alarms have a 1-minute minimum). Storage is `chrome.storage.local` only — `chrome.storage.sync` has an 8KB per-item quota that phrase lists will exceed.

**Core technologies:**
- TypeScript ~5.4: type-checked chrome.* APIs and discriminated union message types prevent silent runtime failures
- Preact ~10.x + Signals: React-compatible DX at 3KB; popup is ~300 lines of UI, React overhead unjustified
- Vite ~5.x + vite-plugin-web-extension ~3.x: handles multi-entry (popup, content, background), more stable than crxjs
- Tailwind CSS ~3.x: zero naming overhead, purged CSS, well-worn Vite path for extension popups
- chrome.storage.local: native MV3, async, survives service worker restarts, no per-item quota limit
- Vitest ~1.x: zero-setup unit tests for timing logic and selection algorithms (no browser needed for pure functions)

### Expected Features

**Must have (table stakes):**
- Message list CRUD + named lists — core product; nothing works without this
- Start/stop toggle + visual status indicator — user needs immediate control and feedback
- Sequential, random, and weighted selection modes — all three are in active requirements; weighted needs per-message weight field
- Configurable msgs/min + timing variance — rate without jitter is obviously a bot
- Content script DOM injection into YouTube Live chat — core mechanism
- Aggressive rate warning in popup — protects users from accidental bans

**Should have (differentiators, defer until core loop validated):**
- Message reordering (up/down buttons, defer drag-and-drop) — improves sequential mode utility
- Live preview of next message — low effort, reduces user anxiety in sequential/weighted modes
- Import/export lists (JSON) — power user escape hatch for cross-machine sharing
- Connection status detection ("no chat found") — eliminates "why isn't it working?" support loop
- Keyboard shortcut to toggle start/stop — cheap win via chrome.commands API

**Defer (v2+):**
- Response/reaction to incoming messages — different product, high fragility
- Multi-platform support (Twitch, TikTok) — each platform is a separate DOM maintenance burden
- Backend/cloud sync — out of scope by project constraint
- Clock-time scheduling — niche, interval-based is sufficient

### Architecture Approach

Two-component architecture: popup + content script, both reading/writing chrome.storage.local directly. No background service worker needed beyond possibly relaying optional messages. Popup sends START/STOP/RELOAD_CONFIG commands via `chrome.tabs.sendMessage`; content script owns the `setTimeout` chain, reads config from storage on each command, and drives the YouTube chat DOM. Storage is the single source of truth — popup reads `config.running` from storage to determine running state, not from a background process.

**Major components:**
1. Popup (popup.js) — list CRUD, config editing, start/stop commands, rate warning, tab detection
2. Content Script (content.js) — send loop (setTimeout chain), YouTube DOM interaction, message listener
3. chrome.storage.local — persists lists, config, running state; shared read/write between popup and content script

### Critical Pitfalls

1. **MV3 service worker terminates after ~30s** — loop MUST live in content script, not service worker; implement from the start, never move it
2. **YouTube contenteditable rejects direct value assignment** — use `document.execCommand('insertText', false, text)` or synthetic `InputEvent`; validate this early, before building the full UI loop
3. **YouTube chat in an iframe** — set `"all_frames": true` in manifest and guard with `window.location` check in content script; also test `iframe.contentDocument` fallback approach
4. **YouTube DOM selectors break without notice** — isolate all selectors in one `selector.ts` module; prefer semantic attributes (`[contenteditable]`, `#input`, aria roles) over class names; layer fallbacks
5. **Sending faster than YouTube slowmode** — warn at >20 msgs/min; check for YouTube error toast after submit; the interval can only be as fast as the streamer's slowmode setting allows

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Project Scaffold + Manifest
**Rationale:** Everything depends on a correct MV3 manifest and build setup. Wrong permissions or missing `all_frames` silently breaks everything downstream. Validate the build pipeline before writing any business logic.
**Delivers:** Working extension skeleton that loads in Chrome with correct permissions; popup renders; content script injects into YouTube.
**Addresses:** Pitfalls 3 (iframe), 8 (under-declared permissions), 9 (CSP inline scripts)
**Key decisions:** Declare `storage`, `tabs`, `scripting`; `host_permissions: *://*.youtube.com/*`; `all_frames: true`; `run_at: document_idle`

### Phase 2: YouTube DOM Interaction (Content Script Core)
**Rationale:** This is the highest-risk item. Validate that text can be inserted and submitted in YouTube Live chat before building the loop, UI, and all other logic on top of it. If this fails, the product cannot exist.
**Delivers:** Proof-of-concept: content script finds chat input, inserts text, submits. Isolated in `selector.ts` + `sender.ts`.
**Addresses:** Pitfalls 1 (service worker trap — loop goes here), 2 (contenteditable), 3 (iframe boundary), 4 (selector fragility), 10 (isolated world)
**Research flag:** NEEDS VERIFICATION — selectors must be tested against live YouTube page; `execCommand` deprecation status should be verified on current Chrome

### Phase 3: Storage Schema + Shared Types
**Rationale:** Both popup and content script read storage. Define the schema and typed wrappers once before building either UI or the send loop, to avoid inconsistency.
**Delivers:** `shared/storage.ts`, `shared/types.ts`, `shared/messages.ts` — typed `StorageSchema`, discriminated union message types, chrome.storage wrappers with error handling.
**Addresses:** Pitfall 6 (storage quota errors — handle rejections), Pitfall 7 (message race — define protocol)

### Phase 4: Send Loop + Message Passing
**Rationale:** With DOM interaction verified and storage schema defined, wire the content script loop and popup command protocol. This is the core automation engine.
**Delivers:** Content script `setTimeout` chain; START/STOP/RELOAD_CONFIG handling; sequential, random, weighted selection; rate + variance computation.
**Addresses:** Pitfall 1 (loop in content script), Pitfall 11 (setTimeout drift — use recursive setTimeout not setInterval), Pitfall 12 (SPA navigation — listen for `yt-navigate-finish`)
**Standard patterns:** setTimeout scheduling is well-documented; no additional research needed

### Phase 5: Popup UI — List Management + Config
**Rationale:** With the engine working, build the UI to manage what it sends and how fast.
**Delivers:** Preact popup with list CRUD (named lists, messages, weights), config panel (msgs/min, variance %, mode selector), chrome.storage persistence.
**Uses:** Preact + Signals, Tailwind, `shared/storage.ts`
**Standard patterns:** Preact + Vite is well-documented; no research needed

### Phase 6: Start/Stop Wiring + Status + Rate Warning
**Rationale:** Connect popup controls to content script, close the feedback loop, and add user protection.
**Delivers:** Start/stop toggle with status indicator; active tab detection with "not on YouTube Live" error; aggressive rate warning (>20 msgs/min threshold).
**Addresses:** Pitfall 5 (rate limiting), Pitfall 7 (message race on tab load), Pattern 3 (graceful no-tab handling)

### Phase 7: Differentiators (Post-Core Validation)
**Rationale:** Validate core loop works before spending time on polish. These features improve UX but are not required for the automation to function.
**Delivers:** Message reordering, live preview of next message, import/export JSON, connection status detection, keyboard shortcut.
**Standard patterns:** All are low-complexity additions; no research needed

### Phase Ordering Rationale

- Phases 1-2 are ordered by risk: scaffold must exist before testing DOM, and DOM test must pass before building anything on top.
- Phase 3 before 4: typed storage contract prevents divergence between popup and content script implementations.
- Phase 4 before 5: proves the engine works with a minimal test harness before building full UI.
- Phase 6 after 5: start/stop wiring requires the popup UI to exist.
- Phase 7 deferred: all differentiators depend on the core loop functioning and validated.

### Research Flags

Phases needing deeper research during planning:
- **Phase 2 (YouTube DOM):** Verify `execCommand('insertText')` still works in current Chrome; verify actual selectors against a live YouTube stream; test iframe vs. main-frame detection. This MUST be done before planning the full implementation.

Phases with standard patterns (skip research-phase):
- **Phase 1:** MV3 manifest structure is fully documented and stable.
- **Phase 3:** TypeScript types and chrome.storage wrappers are straightforward.
- **Phase 4:** setTimeout scheduling and selection algorithms are standard CS.
- **Phase 5:** Preact + Vite + Tailwind is a well-documented combination.
- **Phase 6:** Message passing patterns are covered in MV3 docs.
- **Phase 7:** All differentiators are low-complexity UI additions.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | MV3 constraints are stable; Preact/Vite/Tailwind are well-established; plugin choice (vite-plugin-web-extension) should be verified on GitHub for current maintenance status |
| Features | MEDIUM | Requirements from PROJECT.md are clear; no competitor feature analysis was performed (WebSearch unavailable) — gaps unlikely to matter for v1 scope |
| Architecture | HIGH | Two-component popup+content pattern is the correct MV3 approach; storage schema is well-reasoned; message protocol is minimal and correct |
| Pitfalls | HIGH (MV3) / MEDIUM (YouTube DOM) | MV3 lifecycle and permission pitfalls are well-documented; YouTube-specific findings (selectors, `yt-navigate-finish`) are community-sourced and need runtime validation |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **YouTube selector verification:** Selectors in ARCHITECTURE.md and PITFALLS.md need validation against a live YouTube stream before Phase 2 implementation is locked in. Do this in an exploratory content script before committing to the send logic.
- **`execCommand` deprecation:** `document.execCommand('insertText')` is deprecated per W3C but functional in Chrome content scripts as of mid-2025. Verify it still works in the current Chrome version at implementation time. Have the `InputEvent` approach ready as fallback.
- **`yt-navigate-finish` event:** Community-documented, not an official YouTube API. Validate it fires on SPA navigation in testing. Fallback: use `chrome.webNavigation` to detect tab URL changes in the service worker.
- **vite-plugin-web-extension maintenance:** Check GitHub issues/commit frequency before project start to confirm it's still actively maintained.
- **Competitor analysis gap:** No competitive research was performed (tool limitation). Not blocking for v1 — the requirements are explicit and self-contained.

## Sources

### Primary (HIGH confidence)
- Chrome Developers — Manifest V3 overview: https://developer.chrome.com/docs/extensions/mv3/intro/
- Chrome Developers — Service workers: https://developer.chrome.com/docs/extensions/mv3/service_workers/
- Chrome Developers — chrome.storage API: https://developer.chrome.com/docs/extensions/reference/storage/
- Chrome Developers — chrome.alarms API (minimum 1-min interval): https://developer.chrome.com/docs/extensions/reference/alarms/

### Secondary (MEDIUM confidence)
- vite-plugin-web-extension: https://vite-plugin-web-extension.aklinker1.io/
- YouTube Live chat DOM structure (contenteditable + Polymer pattern) — community-documented, stable pattern
- `yt-navigate-finish` SPA navigation event — community-documented, not official API

### Tertiary (LOW confidence / verify before use)
- `document.execCommand('insertText')` deprecation status — functional as of mid-2025, verify at implementation time
- crxjs GitHub (rejected): https://github.com/crxjs/chrome-extension-tools

*Note: WebSearch and WebFetch were unavailable during this research session. All findings are from training data (cutoff August 2025). Verify current versions and maintenance status before installing.*

---
*Research completed: 2026-03-13*
*Ready for roadmap: yes*
