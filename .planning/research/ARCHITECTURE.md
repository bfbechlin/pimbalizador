# Architecture Patterns

**Domain:** Chrome Extension MV3 — YouTube Live chat automator
**Researched:** 2026-03-13
**Confidence:** HIGH (Chrome MV3 APIs are stable; YouTube DOM patterns MEDIUM — subject to change)

## Recommended Architecture

```
┌─────────────────────────────────────┐
│           POPUP (popup.html/js)     │
│  - UI: lists, config, start/stop    │
│  - Reads/writes chrome.storage.local│
│  - Sends commands to content script │
└────────────────┬────────────────────┘
                 │ chrome.tabs.sendMessage()
                 ▼
┌─────────────────────────────────────┐
│     CONTENT SCRIPT (content.js)     │
│  - Injected into youtube.com/live   │
│  - Owns the sending loop (setInterval)│
│  - Finds chat input, simulates typing│
│  - Reads config from storage directly│
└─────────────────────────────────────┘
                 │ both access
                 ▼
┌─────────────────────────────────────┐
│      chrome.storage.local           │
│  - lists: { [name]: Message[] }     │
│  - activeList: string               │
│  - config: { msgsPerMin, variance,  │
│              mode, running }        │
└─────────────────────────────────────┘
```

No service worker / background script needed. The content script owns the timer loop and runs inside the tab context. The popup issues commands synchronously via message passing.

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| Popup (popup.js) | UI, list CRUD, config editing, start/stop commands | content script via chrome.tabs.sendMessage; storage directly |
| Content Script (content.js) | Owns send loop, DOM interaction with YouTube chat | popup (receives commands); storage (reads config) |
| chrome.storage.local | Persists lists, config, running state | popup (read/write); content script (read) |

### No Background Service Worker

MV3 service workers are ephemeral — they terminate after ~30s of inactivity. An ongoing chat loop running in a service worker would be killed by Chrome. The content script runs inside the active tab, survives as long as the tab is open, and is the correct place for the `setInterval` loop.

Consequence: if the popup needs to know whether the loop is running, it reads `config.running` from storage, not from a background process.

## Data Flow

### Start Sending Flow

```
Popup
  └─ user clicks "Start"
  └─ chrome.tabs.sendMessage(tabId, { type: "START" })
       └─ content script receives message
       └─ reads config + active list from storage
       └─ starts setInterval loop
       └─ each tick: pick message → find input → dispatch events → submit
       └─ writes { running: true } to storage (popup reads this to update UI)
```

### Stop Sending Flow

```
Popup
  └─ user clicks "Stop"
  └─ chrome.tabs.sendMessage(tabId, { type: "STOP" })
       └─ content script clears interval
       └─ writes { running: false } to storage
```

### Config/List Edit Flow

```
Popup
  └─ user edits list or config
  └─ chrome.storage.local.set(...)
  └─ if loop running: send { type: "RELOAD_CONFIG" } to content script
       └─ content script restarts interval with new timing
```

### Popup Open (state sync)

```
Popup opens
  └─ chrome.storage.local.get(["config", "lists", "activeList"])
  └─ renders current state
  └─ queries active tab to check if content script is alive
       └─ chrome.tabs.sendMessage(tabId, { type: "PING" })
       └─ if no response: content script not injected → show warning
```

## YouTube Live Chat DOM Interaction

**Confidence: MEDIUM** — YouTube is a SPA that changes its DOM. Strategy is correct; exact selectors need runtime verification.

### Chat Input Location

YouTube Live chat runs inside an iframe (`ytd-live-chat-frame`) on the main page. The content script must handle two cases:

1. **Chat in same document** (embedded layout): `document.querySelector('#input.yt-live-chat-text-input-field-renderer')` or `div[contenteditable][id="input"]` inside `yt-live-chat-text-input-field-renderer`.
2. **Chat in iframe**: `document.querySelector('iframe#chatframe')` → access `iframe.contentDocument` — only possible because both the page and iframe are on `www.youtube.com` (same origin).

### Simulating Input (the critical pattern)

YouTube chat uses React/Polymer with synthetic event handling. Setting `.value` or `.textContent` directly will not trigger the framework's state update. The correct approach:

```javascript
function sendMessage(text) {
  const input = findChatInput();
  if (!input) return false;

  input.focus();

  // For contenteditable div (YouTube's actual element):
  input.textContent = text;

  // Dispatch input event so framework registers the text
  input.dispatchEvent(new Event('input', { bubbles: true }));

  // Find and click the send button, or dispatch Enter keydown
  const sendBtn = document.querySelector('#send-button button')
               || document.querySelector('yt-button-renderer#send-button button');
  if (sendBtn) {
    sendBtn.click();
  } else {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, bubbles: true }));
  }

  return true;
}
```

**Known issue:** YouTube sometimes requires `document.execCommand('insertText', false, text)` instead of `textContent =` assignment for contenteditable, because React intercepts the native `input` event differently. Both approaches should be tried at runtime.

### Finding the Input (with iframe fallback)

```javascript
function findChatInput() {
  // Try main document first
  let input = document.querySelector(
    'yt-live-chat-text-input-field-renderer #input'
  );
  if (input) return input;

  // Try iframe
  const iframe = document.querySelector('iframe#chatframe');
  if (iframe && iframe.contentDocument) {
    input = iframe.contentDocument.querySelector(
      'yt-live-chat-text-input-field-renderer #input'
    );
  }
  return input || null;
}
```

The content script manifest must declare `"all_frames": false` (default) — it runs in the top frame and accesses the iframe via `iframe.contentDocument`, not by injecting into the iframe separately.

## Message Protocol (Popup ↔ Content Script)

```typescript
type MessageType =
  | { type: "PING" }
  | { type: "START" }
  | { type: "STOP" }
  | { type: "RELOAD_CONFIG" }

type ResponseType =
  | { ok: true }
  | { ok: false; reason: string }
```

All messages from popup use `chrome.tabs.sendMessage(tabId, msg)`. Content script responds synchronously via the `sendResponse` callback. The popup must get the active tab ID first:

```javascript
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
chrome.tabs.sendMessage(tab.id, { type: "START" });
```

Content script must declare `chrome.runtime.onMessage.addListener` and return `true` only if responding asynchronously (not needed for this project — all responses are sync).

## Storage Schema

```typescript
interface StorageSchema {
  lists: {
    [listName: string]: Array<{
      id: string;
      text: string;
      weight?: number; // used only in "weighted" mode
    }>;
  };
  activeList: string;          // key into lists
  config: {
    msgsPerMin: number;        // base rate
    variancePct: number;       // ±% applied to interval
    mode: "random" | "weighted" | "sequential";
    running: boolean;
    sequentialIndex?: number;  // persisted so reload resumes position
  };
}
```

Both popup and content script access storage directly. No relay through a background script needed.

## Patterns to Follow

### Pattern 1: Content Script as Loop Owner

The content script holds `setInterval` and all loop state. The popup only sends commands. This avoids MV3 service worker termination issues and keeps DOM access co-located with loop execution.

### Pattern 2: Storage as Single Source of Truth

Popup writes config → content script reads it on `RELOAD_CONFIG`. No in-memory state shared between components. This survives popup close/reopen without state loss.

### Pattern 3: Graceful No-Tab Handling

Popup must handle the case where the active tab is not a YouTube Live page (content script not injected). Query the tab URL before sending messages. Show a clear "open a YouTube Live tab" message rather than letting `sendMessage` silently fail.

```javascript
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
if (!tab.url?.includes('youtube.com/live') && !tab.url?.includes('youtube.com/watch')) {
  showError("Open a YouTube Live tab first.");
  return;
}
```

### Pattern 4: Interval Timing with Variance

```javascript
function nextInterval(msgsPerMin, variancePct) {
  const baseMs = (60 / msgsPerMin) * 1000;
  const delta = baseMs * (variancePct / 100);
  return baseMs + (Math.random() * 2 - 1) * delta;
}

function scheduleNext() {
  const delay = nextInterval(config.msgsPerMin, config.variancePct);
  timer = setTimeout(() => {
    sendNextMessage();
    scheduleNext();
  }, delay);
}
```

`setTimeout` chain rather than `setInterval` — allows dynamic re-scheduling after each send (variable delay). `setInterval` would lock to a fixed rate.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Loop in Service Worker

**What:** Putting `setInterval` in `background.js` (service worker)
**Why bad:** MV3 service workers terminate after ~30s of inactivity. Chrome will kill the loop. There is no reliable way to keep a service worker alive continuously.
**Instead:** Loop lives in the content script, inside the YouTube tab.

### Anti-Pattern 2: Setting `textContent` Without Dispatching Events

**What:** `input.textContent = text` with no events
**Why bad:** YouTube's Polymer/LitElement framework does not detect DOM mutations without the synthetic `input` event. The send button stays disabled or ignores the text.
**Instead:** Always dispatch `new Event('input', { bubbles: true })` after setting text.

### Anti-Pattern 3: Direct DOM Access Across Extension Contexts

**What:** Popup trying to access `document` of the YouTube tab
**Why bad:** Popup runs in its own extension context — it cannot access the page DOM.
**Instead:** Only the content script can touch the page DOM. Popup delegates via messages.

### Anti-Pattern 4: Aggressive Rates Without Warnings

**What:** Allowing 60+ msgs/min without user warning
**Why bad:** YouTube rate-limits chat senders and may shadow-ban or block the account.
**Instead:** Popup shows a warning (as specified in requirements) when rate exceeds a threshold (suggest: > 10 msgs/min as a sensible warning boundary).

## Build Order (Dependencies)

```
1. Manifest + project scaffolding
      ↓
2. chrome.storage schema + helpers (shared by popup and content script)
      ↓
3. Content script — YouTube DOM interaction (findChatInput, sendMessage)
      ↓ (verify DOM approach works before building UI around it)
4. Content script — message listener + send loop
      ↓
5. Popup UI — list management (CRUD on storage)
      ↓
6. Popup UI — config panel (rate, variance, mode)
      ↓
7. Popup — start/stop wiring + active tab detection
      ↓
8. Popup — rate warning UI
```

Step 3 is the highest-risk item (YouTube DOM). Validate DOM selectors and event dispatch early, before building the full loop and UI on top of it.

## Scalability Considerations

| Concern | Current scope | If extended to more platforms |
|---------|--------------|-------------------------------|
| DOM selectors | Hardcoded for YouTube | Abstract `PlatformAdapter` interface, one per platform |
| Message protocol | Simple string types | Stays same, add message types |
| Storage schema | Flat lists | Add per-platform config if needed |
| Loop owner | Content script | Same pattern per platform |

## Manifest Permissions Required

```json
{
  "manifest_version": 3,
  "permissions": ["storage", "activeTab", "scripting"],
  "host_permissions": ["https://www.youtube.com/*"],
  "action": { "default_popup": "popup.html" },
  "content_scripts": [{
    "matches": ["https://www.youtube.com/*"],
    "js": ["content.js"],
    "run_at": "document_idle"
  }]
}
```

`activeTab` is needed so popup can query the current tab ID. `scripting` is included for optional programmatic injection if the declarative content script hasn't loaded yet (e.g., user installs extension on an already-open YouTube tab).

## Sources

- Chrome Extensions MV3 documentation (developer.chrome.com) — HIGH confidence, knowledge cutoff Aug 2025
- chrome.storage API — HIGH confidence, stable API
- chrome.tabs.sendMessage / chrome.runtime.onMessage — HIGH confidence, stable API
- YouTube Live chat DOM selectors — MEDIUM confidence; selectors derived from known YouTube Polymer structure but YouTube updates its DOM and selectors may need runtime adjustment
- MV3 service worker lifecycle (30s termination) — HIGH confidence, well-documented Chrome behavior
