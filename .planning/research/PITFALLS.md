# Domain Pitfalls

**Domain:** Chrome Extension MV3 — YouTube Live Chat Automation
**Researched:** 2026-03-13
**Confidence note:** Based on training data (cutoff Aug 2025). MV3 service worker behavior and YouTube DOM findings are well-established and HIGH confidence. YouTube-specific selectors are MEDIUM (DOM can shift without notice).

---

## Critical Pitfalls

### Pitfall 1: MV3 Service Worker Terminates Mid-Session

**What goes wrong:** The MV3 service worker is not persistent. Chrome terminates it after ~30 seconds of inactivity. If the timing loop (setInterval / setTimeout) lives in the service worker, it silently dies and comments stop being sent with no error to the user.

**Why it happens:** Developers coming from MV2 expect the background script to stay alive forever. MV3 service workers are ephemeral by design.

**Consequences:** Automation appears to start correctly but stops after the first idle window. User has no feedback.

**Prevention:**
- The timing/scheduling loop MUST live in the content script, not the service worker.
- The content script runs as long as the YouTube tab is open — it is the correct home for the interval.
- The service worker's only job is relaying messages and reacting to popup actions.
- If you need the service worker to wake periodically, use `chrome.alarms` (minimum 1-minute granularity) — but for sub-minute timing this is useless and unnecessary since content script handles it.

**Detection:** Session appears to start, first message may send, then silence. Console shows service worker going inactive.

**Phase:** Foundation / background script setup.

---

### Pitfall 2: YouTube Chat Input Rejects Programmatic Value Assignment

**What goes wrong:** YouTube Live chat uses a React/Polymer-based `contenteditable` div, not a plain `<input>` or `<textarea>`. Setting `element.value = "text"` has no effect. Even `element.textContent = "text"` may not trigger React's internal state, so the send button remains disabled and Enter does nothing.

**Why it happens:** React/Polymer intercept events and manage state internally. The DOM property and the framework state are decoupled. Direct value assignment bypasses the framework's event listeners entirely.

**Consequences:** Content script finds the element, assigns text, fires Enter — nothing is sent. Appears to work in isolation but fails in the real page.

**Prevention:**
- Use `document.execCommand('insertText', false, message)` after focusing the element. This fires the correct `input` event that React listens to. (Note: `execCommand` is deprecated but still works in Chrome content scripts as of 2025 — verify per Chrome release.)
- Alternative: Dispatch a synthetic `InputEvent` with `inputType: 'insertText'` and `data: message`, triggered on the focused contenteditable.
- Always `element.focus()` first, then insert text, then dispatch `keydown` with Enter keyCode (13) on the element.
- Test the full sequence: focus → insert → submit, not just the insert step.

**Detection:** Text does not appear in chat input after script runs, or appears but send button stays greyed out.

**Phase:** Core content script / DOM interaction phase.

---

### Pitfall 3: YouTube Chat Lives Inside a Cross-Origin Iframe

**What goes wrong:** The YouTube chat panel is sometimes served inside a `<iframe src="https://www.youtube.com/live_chat?...">`. Content scripts injected into `youtube.com` with `all_frames: false` (the default) do not run inside this iframe. The content script finds no chat input and silently fails.

**Why it happens:** Developers test on the main frame, find the selector works in DevTools on the top frame, but the actual input is in a child frame.

**Consequences:** `document.querySelector` returns null for the chat input. The script does nothing.

**Prevention:**
- In `manifest.json` content script declaration, set `"all_frames": true`.
- In the content script, add a guard: only activate if `window.location.pathname.startsWith('/live_chat')` (iframe URL) or check `window.self !== window.top`.
- This avoids the script running logic on every YouTube frame unnecessarily.

**Detection:** `querySelector` for the chat input always returns null on the main frame. DevTools on the iframe context finds the element.

**Phase:** Foundation / manifest setup and content script injection.

---

### Pitfall 4: YouTube DOM Selectors Break Without Warning

**What goes wrong:** YouTube's chat UI is built on Polymer web components with generated or obfuscated class names (e.g., `yt-live-chat-text-input-field-renderer`). Element IDs and attributes change with YouTube deployments. A selector that works today breaks in 2 weeks without any notice.

**Why it happens:** YouTube does not publish a stable DOM API. Frontend deployments happen continuously (YouTube uses a rolling deploy model).

**Consequences:** The extension silently stops working after a YouTube update. Users report "it's broken" and the fix requires a new extension release.

**Prevention:**
- Prefer stable semantic selectors over class-based ones: `[contenteditable="true"]` within the chat container, `#input` inside `yt-live-chat-text-input-field-renderer`, aria attributes.
- Layer fallbacks: try multiple selectors in priority order.
- Log a clear error to `console.warn` when no input is found, so debugging is immediate.
- Structure the selector logic in one isolated function (easy to patch in one place when YouTube updates).

**Detection:** Extension worked, then stopped after a YouTube UI update. The targeted element is no longer found.

**Phase:** Core content script. Also a maintenance concern for every future phase.

---

### Pitfall 5: Sending Too Fast Triggers YouTube Rate Limiting / Slowmode

**What goes wrong:** YouTube Live chats have a built-in slowmode (configurable by the streamer, often 3–30 seconds between messages). Sending faster than slowmode allows causes silently dropped messages or a chat error that the content script doesn't catch.

**Why it happens:** The extension calculates its own interval without reading YouTube's slowmode setting. The UI shows an error briefly, the content script doesn't observe it.

**Consequences:** Messages appear to be sent (the input is cleared) but never appear in chat. User thinks the extension works.

**Prevention:**
- After simulating Enter/submit, check for the presence of an error/rate-limit indicator element in the chat DOM (e.g., a "you're sending messages too quickly" toast).
- Expose a minimum safe interval in the UI (e.g., warn if msgs/min > 1 per 3 seconds = 20/min).
- The PROJECT.md already notes the popup should warn on aggressive rates — implement this warning with a concrete minimum threshold, not just a vague warning.

**Detection:** Messages are cleared from input but don't appear in the live chat replay.

**Phase:** Timing/config phase and content script feedback loop.

---

## Moderate Pitfalls

### Pitfall 6: chrome.storage.local Quota Exceeded for Large Message Lists

**What goes wrong:** `chrome.storage.local` has a 10 MB total quota. Individual `set` operations have a 8 KB limit per key by default, but `chrome.storage.local` is more generous (no per-item limit documented, 10 MB total). Storing hundreds of named lists with many messages hits the total cap silently — `chrome.storage.local.set` fails with a quota error that is only catchable in the callback/promise rejection.

**Why it happens:** Developers don't handle the storage `set` rejection.

**Prevention:**
- Always handle the `chrome.runtime.lastError` or promise rejection from `storage.set`.
- Show a user-facing error if storage fails.
- For this use case (message lists), quota should not be a real problem — flag it only in error handling.

**Detection:** Storage calls fail silently; data is not persisted across sessions.

**Phase:** Storage / data persistence phase.

---

### Pitfall 7: Popup → Content Script Message Race on Tab Load

**What goes wrong:** The popup sends a `startAutomation` message via `chrome.tabs.sendMessage` before the content script has finished injecting or before the YouTube chat iframe has loaded. The message is lost, no error is shown to the user.

**Why it happens:** The popup has no knowledge of whether the content script is ready. `chrome.tabs.sendMessage` throws if no listener is registered.

**Consequences:** User clicks "Start", nothing happens.

**Prevention:**
- Wrap `chrome.tabs.sendMessage` in a try/catch (or handle promise rejection).
- Implement a readiness ping: content script sends `{type: 'READY'}` to the service worker on load; service worker tracks which tabs are ready. Popup checks tab readiness before enabling the Start button.
- Simpler alternative: content script polls for the chat input on a short interval (500ms) and only reports ready once found.

**Detection:** "Start" click has no effect on tabs that were just opened or navigated.

**Phase:** Popup ↔ content script communication phase.

---

### Pitfall 8: MV3 Manifest Permissions Under-Declared

**What goes wrong:** Forgetting to declare `"host_permissions": ["*://*.youtube.com/*"]` or omitting `"storage"` from `"permissions"`. Chrome silently blocks API calls without these.

**Prevention:**
- Required permissions for this project:
  - `"permissions": ["storage", "scripting", "tabs"]`
  - `"host_permissions": ["*://*.youtube.com/*"]`
- `"scripting"` is needed if using `chrome.scripting.executeScript`.
- `"tabs"` is needed to query active tabs and send messages to them.
- Test with a clean Chrome profile to catch permission errors early.

**Detection:** `chrome.storage` or `chrome.tabs` calls fail with permission errors in the service worker console.

**Phase:** Foundation / manifest setup.

---

### Pitfall 9: CSP Blocks Inline Scripts in the Extension Popup

**What goes wrong:** MV3 enforces a strict Content Security Policy. Inline `<script>` tags and `eval` in popup HTML are blocked. Any popup code in a `<script>` tag in the HTML file fails silently.

**Prevention:**
- All popup JavaScript MUST be in external `.js` files referenced via `<script src="popup.js">`.
- Never use inline event handlers (`onclick="..."`).

**Detection:** Popup UI does not respond to clicks. CSP errors visible in DevTools.

**Phase:** Foundation / popup build.

---

### Pitfall 10: Content Script Isolated World Cannot Access Page's JavaScript Context

**What goes wrong:** Developers try to call YouTube's internal JS API (e.g., accessing Polymer component properties directly) from the content script. This fails because content scripts run in an isolated world — they see the DOM but not the page's JS variables/objects.

**Why it happens:** DevTools console runs in the page context; things that work there don't work in the content script.

**Consequences:** Attempts to access `document.querySelector('yt-live-chat-app').data` or similar return undefined.

**Prevention:**
- Stick to DOM manipulation only (events, contenteditable, click simulation). Do not rely on accessing Polymer/React internals.
- If page JS access is strictly needed, inject a `<script>` tag into the DOM (page context) and communicate via `window.postMessage` — but this is complex and fragile. Avoid it.

**Detection:** Properties accessible in DevTools console return undefined in content script.

**Phase:** Core content script phase.

---

## Minor Pitfalls

### Pitfall 11: setInterval Drift for Timing Accuracy

**What goes wrong:** Using `setInterval` for message timing accumulates drift over long sessions. At high variance settings, the actual msgs/min diverges from the configured value.

**Prevention:**
- Use `setTimeout` recursively, recalculating the next delay each iteration from `Date.now()` as the reference point.
- For this use case (human-like chat), small drift is acceptable — document the limitation rather than over-engineering.

**Phase:** Timing logic phase.

---

### Pitfall 12: Content Script Re-Injection on YouTube SPA Navigation

**What goes wrong:** YouTube is a Single Page Application. Navigating from one video to another does not trigger a full page reload, so the content script is not re-injected. State from the previous live (e.g., a running interval) persists unexpectedly on the new page.

**Prevention:**
- Listen for `yt-navigate-finish` custom event (YouTube's SPA navigation event) in the content script to detect navigation.
- On navigation, clear any running intervals and re-scan for the chat input.
- Alternatively, use `chrome.webNavigation` in the service worker to detect navigation and signal the content script to reinitialize.

**Detection:** Extension keeps running on a non-live page after navigation, or fails to find chat on a newly navigated live.

**Phase:** Core content script phase.

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|----------------|------------|
| Manifest & permissions setup | Under-declared permissions, missing `all_frames` | Declare `storage`, `tabs`, `scripting`, `host_permissions` and `all_frames: true` upfront |
| Service worker / background | Scheduling loop in service worker dies after 30s | Move all interval logic to content script |
| Content script DOM interaction | YouTube contenteditable rejects `.value` assignment | Use `execCommand('insertText')` or synthetic `InputEvent` |
| Content script injection target | Chat input not found (iframe boundary) | Set `all_frames: true`, guard with `window.location` check |
| Popup ↔ content script comms | Message lost before content script ready | Implement readiness handshake or handle sendMessage errors |
| Timing configuration | Sending faster than YouTube slowmode | Warn at >20 msgs/min, observe submit error elements |
| Long-running sessions | SPA navigation leaves stale intervals | Listen for `yt-navigate-finish`, reinitialize on nav |
| Popup HTML | Inline scripts blocked by CSP | External JS files only |

---

## Sources

- Training knowledge (Chrome Extensions MV3 documentation, cutoff Aug 2025) — HIGH confidence for MV3 lifecycle, permissions, CSP, storage limits
- YouTube Live chat DOM behavior based on well-documented community findings (contenteditable + React/Polymer pattern) — MEDIUM confidence; YouTube can change selectors at any time
- `yt-navigate-finish` event is a community-documented pattern, not an official YouTube API — MEDIUM confidence, validate in testing
- `execCommand('insertText')` deprecation status: deprecated per W3C but functional in Chrome content scripts as of mid-2025 — verify against current Chrome version before shipping
