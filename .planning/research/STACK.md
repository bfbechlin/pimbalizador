# Technology Stack

**Project:** Pimbalizador — Chrome Extension MV3, YouTube Live chat automation
**Researched:** 2026-03-13 (base); GA4 section updated 2026-03-20
**Confidence note:** Base stack from training data (Aug 2025). GA4 section verified via official docs + Chrome developer docs (2026-03-20).

---

## Recommended Stack

### Core Extension Platform

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Chrome Extension Manifest V3 | latest | Extension runtime contract | Required by Chrome Web Store since Jan 2023; MV2 fully deprecated |
| TypeScript | ~5.4 | Language | Type safety on chrome.* APIs, catches message shape mismatches at compile time — critical when popup↔content script comms can silently fail |

### Build Tooling

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Vite | ~5.x | Bundler/dev server | Fast HMR, native ESM, simpler config than webpack. Handles multi-entry (popup, content script, background) with `rollupOptions.input` |
| vite-plugin-web-extension | ~3.x | Chrome Extension Vite integration | Handles manifest.json as Vite entry, multi-entry bundling. More stable than crxjs beta as of mid-2025. |

### UI (Popup)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Preact | ~10.x | Popup UI framework | Identical API to React, 3KB vs 45KB. Popup HTML is a small single-page view — no need for React's weight. |
| Preact signals | ~1.x | State management | Built-in reactivity for Preact; simpler than useState chains for popup state |

### Styling (Popup)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Tailwind CSS | ~3.x | Utility CSS | No class naming overhead, purges unused styles to near-zero CSS bundle, works well with Vite. |

### Storage

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| chrome.storage.local | browser API | Persist lists, configs, state, GA4 credentials | Native to MV3, async, survives service worker restarts. |

**Do NOT use:** `localStorage` — not accessible from service workers. `chrome.storage.sync` — 8KB/item quota; phrase lists can exceed it.

### Messaging

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| chrome.runtime.sendMessage / chrome.tabs.sendMessage | browser API | Popup ↔ content script comms | Native MV3 API, no wrapper needed. Typed with `@types/chrome`. |

### Type Definitions

| Library | Version | Purpose |
|---------|---------|---------|
| @types/chrome | ~0.0.270+ | TypeScript types for all chrome.* APIs |

### Testing

| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| Vitest | ~1.x | Unit tests | Same config as Vite, zero additional setup. |

---

## GA4 Measurement Protocol Integration (v1.1 GA)

### Decision: No External Library

**Zero new dependencies.** GA4 Measurement Protocol is a plain HTTP POST. The existing stack provides everything needed:

| Capability | Mechanism | Available? |
|------------|-----------|------------|
| HTTP POST to GA4 | `fetch()` — native, works in service workers | Yes |
| UUID for `client_id` | `crypto.randomUUID()` — Web Crypto API, available in MV3 service workers | Yes |
| Persist credentials + `client_id` | `chrome.storage.local` | Yes |
| Typed payloads | TypeScript interfaces | Yes |

**Confidence:** HIGH — Chrome's official GA4 extension tutorial uses this exact pattern.

### API Endpoint

```
POST https://www.google-analytics.com/mp/collect?measurement_id=G-XXXXXXX&api_secret=XXXXXXXXXX
```

Debug endpoint (validation only — events NOT recorded in GA4 reports):
```
POST https://www.google-analytics.com/debug/mp/collect?measurement_id=G-XXXXXXX&api_secret=XXXXXXXXXX
```

### Request Structure

```typescript
interface GA4Payload {
  client_id: string;           // required, persistent UUID per install
  user_id?: string;
  timestamp_micros?: number;
  events: GA4Event[];          // max 25 per request
}

interface GA4Event {
  name: string;                // max 40 chars, alphanumeric + underscore, starts with letter
  params?: {
    session_id?: string;       // required for Realtime reports
    engagement_time_msec?: number; // required for Realtime reports
    [key: string]: unknown;
  };
}
```

### Response Behavior

- Production endpoint returns `204 No Content`. A `204` does NOT confirm validity — GA4 silently drops malformed events.
- Debug endpoint returns `200` with `{"validationMessages": [...]}`. Use only during development.
- Never rely on HTTP status for success confirmation in production.

### Protocol Limits (HIGH confidence — official Google docs)

| Limit | Value |
|-------|-------|
| Events per request | 25 max |
| Parameters per event | 25 max |
| Event name length | 40 chars |
| Parameter value length | 100 chars (strings) |
| `client_id` | Non-empty string required |

### manifest.json Changes Required

Add `https://www.google-analytics.com/` to `host_permissions`. MV3 requires explicit host permission for any cross-origin `fetch()` from extension context (service worker or popup).

```json
{
  "host_permissions": [
    "*://www.youtube.com/*",
    "https://www.google-analytics.com/"
  ]
}
```

**Confidence:** HIGH — MV3 blocks all cross-origin fetches without `host_permissions`.

### Integration Architecture

| Context | Can fetch GA4 directly? | Recommended |
|---------|------------------------|-------------|
| Background service worker | Yes — `fetch()` works | Send directly |
| Popup | Yes — `fetch()` works | Send directly |
| Content script | Technically yes, but runs in page context; page CSP could interfere | Message SW; SW sends |

**Recommendation:** Route all GA4 sends through the service worker. Content script uses `chrome.runtime.sendMessage({ type: 'TRACK_EVENT', ... })` and the SW calls `fetch`. This avoids page-level CSP interference and centralizes analytics logic in one place.

### client_id Strategy

```typescript
async function getOrCreateClientId(): Promise<string> {
  const result = await chrome.storage.local.get('ga4_client_id');
  if (result.ga4_client_id) return result.ga4_client_id;
  const id = crypto.randomUUID();  // Web Crypto API — no import needed
  await chrome.storage.local.set({ ga4_client_id: id });
  return id;
}
```

- `crypto.randomUUID()` is available natively in MV3 service workers.
- UUID v4 format is accepted by GA4 as `client_id` (no need for GA's legacy `XXXXXXXXXX.YYYYYYYYYY` format).
- Stored in `chrome.storage.local` — persists until extension is uninstalled.

### Credentials Storage

`measurement_id` and `api_secret` are user-configurable per PROJECT.md. Store in `chrome.storage.local` under dedicated keys (e.g., `ga4_measurement_id`, `ga4_api_secret`). Read from storage before each batch or cache in-memory in the SW.

### What NOT to Use

| Approach | Why it fails |
|----------|-------------|
| `gtag.js` loaded remotely | MV3 prohibits loading remote scripts at runtime |
| `gtag.js` bundled locally | Requires `window`/`document` — absent in service workers |
| Firebase Analytics SDK | Explicitly not supported in service workers |
| Any CDN-fetched analytics library | Violates MV3 remote code execution policy |
| `navigator.sendBeacon()` in content script | Subject to page CSP; harder to centralize; unreliable in SW context |

---

## MV3 Constraints Summary

### Service Worker Background

MV3 background scripts are service workers — Chrome kills them when idle. Timers (`setInterval`) for comment scheduling MUST live in the content script (tied to the tab's lifetime), not the SW. SW is appropriate for stateless operations like sending GA4 events (fire-and-forget fetch).

### Content Security Policy

No `eval()`, no inline scripts in HTML files, no remote scripts. Vite's `vite-plugin-web-extension` handles this correctly.

### Permissions

```json
{
  "permissions": ["storage", "tabs", "activeTab"],
  "host_permissions": [
    "*://www.youtube.com/*",
    "https://www.google-analytics.com/"
  ]
}
```

### chrome.alarms Minimum Interval

MV3 `chrome.alarms` has a 1-minute minimum. Since users configure sub-minute intervals (e.g., 3 msgs/min = 20s), `setInterval` in content script is required. Alarms cannot be used for scheduling.

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| GA4 integration | Measurement Protocol (raw fetch) | gtag.js | Requires `window`/DOM; MV3 bans remote scripts |
| GA4 integration | Measurement Protocol (raw fetch) | Firebase Analytics SDK | Not supported in service workers |
| GA4 integration | No library (native fetch) | ga4-mp npm package | Unnecessary abstraction over a single POST call |
| Bundler | Vite + vite-plugin-web-extension | Webpack | webpack config is significantly more verbose |
| UI Framework | Preact | React | 15x larger bundle, identical API |
| Background scheduling | Content script setInterval | chrome.alarms | 1-minute minimum interval; sub-minute required |
| Storage | chrome.storage.local | chrome.storage.sync | sync has 8KB/item quota — phrase lists will exceed it |

---

## Installation

```bash
# Existing project — no new dependencies needed for GA4
# Only manifest.json changes required (host_permissions)

# Existing dev setup:
npm install -D vite-plugin-web-extension @types/chrome tailwindcss postcss autoprefixer vitest
npm install preact @preact/signals
```

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| GA4 Measurement Protocol endpoint + payload | HIGH | Official Google docs |
| No external library needed | HIGH | Chrome official GA4 extension tutorial confirms native fetch pattern |
| crypto.randomUUID() in MV3 service workers | HIGH | Web Crypto API is part of the service worker global scope |
| host_permissions requirement | HIGH | MV3 requires explicit host_permissions for cross-origin fetch |
| Content script → SW routing recommendation | HIGH | CSP issue with page context confirmed in community reports |
| MV3 constraints (service worker, CSP, alarms) | HIGH | Well-documented, stable since 2023 |
| Vite + vite-plugin-web-extension | HIGH | Active project, used in production across many extensions |
| YouTube contenteditable DOM approach | MEDIUM | execCommand deprecated but functional in Chrome; YouTube may change DOM |

---

## Sources

- [Use Google Analytics 4 — Chrome Extensions](https://developer.chrome.com/docs/extensions/how-to/integrate/google-analytics-4) — official Chrome docs, HIGH confidence
- [GA4 Measurement Protocol Reference](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference) — official Google, HIGH confidence
- [GA4 Measurement Protocol Sending Events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events) — official Google, HIGH confidence
- [GA4 Validating Events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/validating-events) — official Google, HIGH confidence
- [Declare Permissions — Chrome Extensions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) — official Chrome docs, HIGH confidence
- [GA4 + Manifest V3 — Chromium Extensions group](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/qe_vHkOtwkQ) — community discussion, MEDIUM confidence
- Chrome Developers — Manifest V3 overview: https://developer.chrome.com/docs/extensions/mv3/intro/
- Chrome Developers — chrome.storage API: https://developer.chrome.com/docs/extensions/reference/storage/
- Chrome Developers — chrome.alarms API: https://developer.chrome.com/docs/extensions/reference/alarms/
