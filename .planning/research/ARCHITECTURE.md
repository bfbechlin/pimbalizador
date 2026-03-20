# Architecture Patterns

**Domain:** Chrome Extension MV3 — YouTube Live chat automator
**Researched:** 2026-03-20 (v1.1 GA4 analytics integration update)
**Confidence:** HIGH (GA4 Measurement Protocol + Chrome APIs are stable)

---

## Current Architecture (v1.0)

```
┌─────────────────────────────────────────────────────┐
│                POPUP (popup.html)                   │
│  Preact + signals, TabConfig per tab in storage     │
│  Views: ControlView / MensagensView / AdminView     │
└──────────────────┬──────────────────────────────────┘
                   │ chrome.tabs.sendMessage()
                   ▼
┌─────────────────────────────────────────────────────┐
│             CONTENT SCRIPT (content/index.ts)       │
│  Injected into *.youtube.com/*                      │
│  Owns send loop (loop.ts), DOM interaction          │
│  Sends STATUS messages back to popup/background     │
└───────┬─────────────────────┬───────────────────────┘
        │ chrome.runtime       │ chrome.storage.local
        │ .sendMessage()       │ tab_state_N / tab_chat_N
        ▼                      │
┌─────────────────┐            │
│   BACKGROUND    │◄───────────┘
│  (service worker│  chrome.storage.onChanged
│  background/    │  Manages icon, handles toggle
│  index.ts)      │  command, cleans up on tab close
└─────────────────┘
        │ all contexts read/write
        ▼
┌─────────────────────────────────────────────────────┐
│              chrome.storage.local                   │
│  lists: MessageList[]                               │
│  tab_state_N: 'running' | 'stopped'                 │
│  tab_config_N: SendConfig                           │
│  tab_chat_N: ChatStatus                             │
│  debug: boolean                                     │
└─────────────────────────────────────────────────────┘
```

---

## GA4 Integration: Where the Module Lives

**Decision: analytics module lives in the background service worker.**

Rationale:

1. **fetch() works in service workers.** MV3 service workers support `fetch()` natively. POST to `https://www.google-analytics.com/mp/collect` from background is valid and does not require remote code execution — only data transmission. This is Measurement Protocol, not gtag.js or Firebase Analytics (both incompatible with service workers).

2. **Background is already the coordination point.** The background already listens to START/STOP commands (via `chrome.commands`), observes `chrome.storage.onChanged` for state transitions, and handles tab lifecycle. These are exactly the events that need GA4 tracking.

3. **Content script should not own network requests.** The content script runs in the YouTube page context. Adding outbound fetch() to google-analytics.com from there would require adding `https://www.google-analytics.com/*` to `host_permissions` and would mix page-interacting code with analytics concerns.

4. **Popup should not own analytics.** Popup is ephemeral — it closes after user interaction. Events that need tracking (message_sent, session_stop on tab close) happen when the popup is not open.

5. **Service worker termination is acceptable.** The concern about service worker termination does not apply here — analytics calls are fire-and-forget. The background does not need to stay alive for the send loop (loop lives in content script). If a GA4 call fires and the worker terminates before the response, the cost is one dropped event. This is acceptable for analytics.

---

## Updated Architecture with GA4

```
┌─────────────────────────────────────────────────────┐
│                POPUP (popup.html)                   │
│  AdminView gains: measurement_id + api_secret fields│
│  Saves to chrome.storage.local on change            │
└──────────────────┬──────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────┐
│             CONTENT SCRIPT (content/index.ts)       │
│  Sends new message: ANALYTICS_EVENT to background   │
│  Fires on: message_sent (per message in loop)       │
│  Fires on: error (retryCount exceeded)              │
│  Provides: message text, tabId, loop config         │
└───────────────────────┬─────────────────────────────┘
                        │ chrome.runtime.sendMessage
                        │ { type: 'ANALYTICS_EVENT', ... }
                        ▼
┌─────────────────────────────────────────────────────┐
│         BACKGROUND SERVICE WORKER                   │
│  NEW: analytics.ts module                           │
│  - Reads ga_config from storage (measurement_id,    │
│    api_secret, client_id)                           │
│  - Fires GA4 events via fetch()                     │
│  Existing triggers that now also fire GA4:          │
│  - chrome.commands toggle → start/stop events       │
│  - chrome.storage.onChanged tab_state_N transitions │
│  - chrome.tabs.onRemoved → session_end event        │
└──────┬──────────────────────┬───────────────────────┘
       │ fetch() POST          │ read
       ▼                       ▼
┌──────────────────┐  ┌────────────────────────────┐
│ GA4 Measurement  │  │   chrome.storage.local      │
│ Protocol API     │  │  + ga_client_id (new)       │
│ /mp/collect      │  │  + ga_measurement_id (new)  │
└──────────────────┘  │  + ga_api_secret (new)      │
                      └────────────────────────────┘
```

---

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `src/shared/analytics.ts` (NEW) | `AnalyticsEvent` type, `buildPayload()`, `sendEvent()` — pure functions, no Chrome API imports | background (imported) |
| `src/background/index.ts` (MODIFIED) | Import analytics module; fire events on state transitions; read ga_config from storage | analytics.ts, chrome.storage.local, GA4 API |
| `src/content/index.ts` (MODIFIED) | Send `ANALYTICS_EVENT` message to background after successful send, on error | background via chrome.runtime.sendMessage |
| `src/shared/messages.ts` (MODIFIED) | Add `ToBackground` message type for `ANALYTICS_EVENT` | content, background |
| `src/shared/types.ts` (MODIFIED) | Add `GaConfig` interface; add `ga_client_id`, `ga_measurement_id`, `ga_api_secret` to `StorageSchema` | all contexts |
| `src/popup/views/AdminView.tsx` (MODIFIED) | Add `measurement_id` + `api_secret` input fields; save to storage | chrome.storage.local |

---

## Data Flow: message_sent Event

```
content/loop.ts: send() returns true
  └─ content/index.ts: send callback succeeds
  └─ chrome.runtime.sendMessage({
       type: 'ANALYTICS_EVENT',
       eventName: 'message_sent',
       params: { message_text: item.text, mode: payload.mode, tab_id: myTabId }
     })
       └─ background/index.ts: onMessage handler
       └─ reads ga_config from storage (measurement_id, api_secret, client_id)
       └─ if ga_config incomplete: no-op (analytics not configured)
       └─ analytics.sendEvent(ga_config, 'message_sent', params)
             └─ fetch('https://www.google-analytics.com/mp/collect?...', {
                  method: 'POST',
                  body: JSON.stringify({ client_id, session_id, events: [...] })
                })
             └─ fire-and-forget (no await needed)
```

## Data Flow: start/stop Events

```
background/index.ts: chrome.commands toggle or chrome.storage.onChanged
  └─ state transitions: stopped→running (start), running→stopped (stop)
  └─ reads ga_config + session start time from storage
  └─ analytics.sendEvent(ga_config, 'session_start' | 'session_stop', {
       tab_id, duration_ms (for stop), config snapshot
     })
```

---

## client_id Persistence

**Location:** `chrome.storage.local` key `ga_client_id`

**Generation:** UUID v4, generated once on first analytics event if absent. Background generates it, stores it, then reuses on all subsequent calls.

```
background startup or first analytics call:
  └─ chrome.storage.local.get('ga_client_id')
  └─ if undefined: generate crypto.randomUUID()
  └─ chrome.storage.local.set({ ga_client_id: uuid })
  └─ use uuid as client_id in all GA4 payloads
```

`crypto.randomUUID()` is available in MV3 service workers (Web Crypto API). No external library needed.

**Do NOT use tab ID as client_id.** Tab IDs are ephemeral and reset across sessions. client_id must survive extension restarts to identify the same installation across sessions.

---

## session_id Management

**Definition:** One session = one continuous START→STOP cycle on a tab.

**Location:** In-memory in background service worker. Also written to `chrome.storage.local` as `tab_session_start_N` (Unix ms timestamp) so it survives brief service worker restarts.

**session_id value:** Unix timestamp (ms) of session start. Simple, no collision risk within a single installation.

```
START event fires:
  └─ session_id = Date.now()
  └─ chrome.storage.local.set({ [`tab_session_start_${tabId}`]: session_id })

STOP event fires:
  └─ reads tab_session_start_N from storage
  └─ duration_ms = Date.now() - session_start
  └─ clears tab_session_start_N from storage
  └─ includes session_id and duration_ms in session_stop event
```

GA4 requires `session_id` and `engagement_time_msec` for events to appear in Realtime and standard reports. Include both in every event payload.

---

## GA4 Event Taxonomy

| Event Name | Fired By | Key Parameters |
|------------|----------|----------------|
| `session_start` | background (START transition) | `tab_id`, `msgs_per_min`, `variance_pct`, `mode`, `list_id` |
| `session_stop` | background (STOP transition or tab close) | `tab_id`, `session_id`, `duration_ms`, `messages_sent_count` |
| `message_sent` | content → background | `tab_id`, `session_id`, `message_text`, `mode` |
| `send_error` | content → background | `tab_id`, `session_id`, `error_detail`, `retry_count` |
| `config_changed` | background (storage.onChanged) | changed fields |

The `messages_sent_count` for session_stop requires the background to maintain a per-tab counter, reset on START, incremented on each `ANALYTICS_EVENT` message from content.

---

## Manifest Changes Required

Add to `host_permissions`:
```json
"https://www.google-analytics.com/*"
```

Without this, `fetch()` to GA4 from the service worker will be blocked by the extension's CSP. No additional `permissions` entries are needed — `storage` is already declared.

**Note:** This host permission will be visible to users in Chrome's permission review. It is the only viable approach for Measurement Protocol from a service worker.

---

## New Module: `src/shared/analytics.ts`

Pure module (no Chrome API calls). Importable by background and testable in Node.

Responsibilities:
- Define `GaEvent` type
- `buildPayload(clientId, sessionId, eventName, params)` → GA4 request body
- `sendEvent(config, clientId, sessionId, eventName, params)` → calls fetch, fire-and-forget
- `generateClientId()` → `crypto.randomUUID()`

The background owns storage I/O (reading client_id, session_id, ga_config). analytics.ts receives values as arguments — it does not call `chrome.storage` directly.

---

## Storage Schema Additions

```typescript
interface StorageSchema {
  // existing
  lists: MessageList[];
  debug: boolean;

  // new (v1.1)
  ga_client_id: string;           // UUID, generated once, never changes
  ga_measurement_id: string;      // user-configured, e.g. "G-XXXXXXXXXX"
  ga_api_secret: string;          // user-configured, from GA4 admin
}

// tab-scoped keys (not in typed schema, use getTabStorageKey)
// tab_session_start_N: number  (Unix ms, session start timestamp)
// tab_messages_sent_N: number  (counter, reset on each START)
```

---

## Build Order (v1.1 additions)

```
1. types.ts — add GaConfig fields to StorageSchema
      ↓
2. messages.ts — add ANALYTICS_EVENT to ToBackground union
      ↓
3. shared/analytics.ts (NEW) — pure functions, write tests
      ↓
4. background/index.ts — read/write client_id on init; handle
   ANALYTICS_EVENT messages; fire start/stop/error events
   on existing state transitions
      ↓
5. content/index.ts — send ANALYTICS_EVENT after successful
   send in loop callback; send on error path
      ↓
6. popup/views/AdminView.tsx — add measurement_id + api_secret
   fields, read/write from storage
      ↓
7. manifest.json — add google-analytics.com host_permission
```

Steps 3 and 4 are independent of content script and popup changes. Analytics module can be developed and tested (with mocked fetch) before wiring content script changes.

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Analytics in Content Script

**What:** Calling fetch() to GA4 directly from content script
**Why bad:** Requires adding google-analytics.com to host_permissions AND mixing page-interaction code with network I/O; content script context is noisier and harder to test
**Instead:** Content script sends a message to background; background owns all outbound network

### Anti-Pattern 2: Blocking on GA4 Response

**What:** `await sendEvent(...)` in the hot path (after each message send)
**Why bad:** Adds latency to the send loop; GA4 call failure should never block message sending
**Instead:** Fire-and-forget — `sendEvent()` calls `fetch()` without awaiting; errors are swallowed silently or logged to console when debug=true

### Anti-Pattern 3: Hardcoded measurement_id / api_secret

**What:** Baking credentials into source code
**Why bad:** Extension is distributed to end users who may want their own GA4 property; credentials in code are visible to anyone who unpacks the CRX
**Instead:** Both values stored in chrome.storage.local, configurable via AdminView; empty string = analytics disabled

### Anti-Pattern 4: Using Tab ID as client_id

**What:** `client_id = tabId.toString()`
**Why bad:** Tab IDs reset every browser session; GA4 will see each browser restart as a new user
**Instead:** Generate UUID once per installation, persist in chrome.storage.local

### Anti-Pattern 5: Sending events when ga_config is incomplete

**What:** Calling fetch with undefined measurement_id or api_secret
**Why bad:** GA4 will reject the request (400); creates noise in error logs
**Instead:** Guard in background — if `ga_measurement_id` or `ga_api_secret` is falsy, skip all analytics calls silently

---

## Patterns to Follow

### Pattern 1: Fire-and-Forget Analytics

```typescript
function sendEvent(...) {
  fetch(endpoint, { method: 'POST', body: JSON.stringify(payload) })
    .catch(() => {});
}
```

No await. Errors absorbed. Send loop is not affected by GA4 availability.

### Pattern 2: Lazy client_id Init

```typescript
async function getClientId(): Promise<string> {
  const stored = await getStorageKey('ga_client_id');
  if (stored) return stored;
  const id = crypto.randomUUID();
  await setStorageKey('ga_client_id', id);
  return id;
}
```

Called once in background at startup. Result cached in background module scope.

### Pattern 3: Guard Before Every Outbound Call

```typescript
async function tryTrack(eventName: string, params: Record<string, unknown>) {
  const [measurementId, apiSecret] = await Promise.all([
    getStorageKey('ga_measurement_id'),
    getStorageKey('ga_api_secret'),
  ]);
  if (!measurementId || !apiSecret) return;
  sendEvent(measurementId, apiSecret, clientId, sessionId, eventName, params);
}
```

---

## GA4 Measurement Protocol Endpoint

```
POST https://www.google-analytics.com/mp/collect
  ?measurement_id={G-XXXXXXXXXX}
  &api_secret={secret}

Content-Type: application/json

{
  "client_id": "{uuid}",
  "events": [{
    "name": "{event_name}",
    "params": {
      "session_id": "{unix_ms_string}",
      "engagement_time_msec": 100,
      "{custom_param}": "{value}"
    }
  }]
}
```

`engagement_time_msec` must be present for events to appear in Realtime reports. Use a nominal value (100ms) for non-page-view events.

Debug endpoint (for development): `https://www.google-analytics.com/debug/mp/collect` — returns validation response body. Switch via `debug` flag from existing `StorageSchema.debug`.

---

## Sources

- [Use Google Analytics 4 — Chrome Extensions](https://developer.chrome.com/docs/extensions/how-to/integrate/google-analytics-4) — HIGH confidence, official Chrome docs
- [GA4 Measurement Protocol Reference](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference) — HIGH confidence, official Google docs
- [GA4 Measurement Protocol Overview](https://developers.google.com/analytics/devguides/collection/protocol/ga4) — HIGH confidence, official Google docs
- [session_id in GA4 Measurement Protocol](https://trackingchef.com/google-analytics/how-to-add-session-id-to-ga4-measurement-protocol-events/) — MEDIUM confidence, community source
- Existing codebase (`src/background/index.ts`, `src/content/index.ts`, `src/shared/`) — HIGH confidence, direct inspection
