# Phase 9: Analytics Foundation - Research

**Researched:** 2026-03-20
**Domain:** GA4 Measurement Protocol + Chrome Extension MV3 service worker patterns
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Dev/prod endpoint**
- Endpoint controlled by existing `debug` flag in `StorageSchema`
- `debug === true` → `/debug/mp/collect` (DebugView, not stored)
- `debug === false` → `/mp/collect` (production, data persisted)
- `analytics.ts` reads `debug` from storage per call

**Failure behavior**
- GA4 fetch failures silent in production — extension never breaks
- If `debug === true`, log via `console.error` in background context
- No user notification in any case

**client_id initialization**
- Eager: generated and persisted on `chrome.runtime.onInstalled` + `chrome.runtime.onStartup`
- `crypto.randomUUID()` — no external deps
- Storage key: `ga_client_id` (dynamic string key, outside typed `StorageSchema` — same pattern as `tab_*`)
- Never regenerated after creation; survives reinstallation via `chrome.storage.local`

**session_id**
- Generated at START time per tab, as Unix timestamp ms (`Date.now()`)
- Storage key: `tab_session_${tabId}` (existing `tab_*` pattern)
- Persisted immediately via `setTabStorageKey` — survives service worker restart
- Removed with other `tab_*` keys on `chrome.tabs.onRemoved`

**Routing architecture**
- All GA4 fetch in `src/shared/analytics.ts`, called ONLY from background
- Content script NEVER calls fetch to google-analytics.com (YouTube CSP blocks it)
- Content script will send `ANALYTICS_EVENT` via `chrome.runtime.sendMessage` (Phase 10)
- `analytics.ts` is pure: no Chrome API imports, testable with Vitest + mocked fetch

**ga-config.ts**
- Hardcodes `measurement_id` + `api_secret` (not user-configurable in this phase)

### Claude's Discretion
- Internal function structure in `analytics.ts` (`buildPayload`, `sendEvent`, etc.)
- Naming of GA storage keys (`ga_client_id` set above, payload format is free)
- `engagement_time_msec` strategy (delta since last event or fixed per event)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ANLX-01 | `measurement_id` and `api_secret` hardcoded in `src/shared/ga-config.ts` | `ga-config.ts` structure documented; no storage read needed — pure export |
| ANLX-02 | `client_id` generated once via `crypto.randomUUID()`, persisted in `chrome.storage.local` | Eager init pattern on `onInstalled`+`onStartup`; `getTabStorageKey`/`setTabStorageKey` via string key `ga_client_id` |
| ANLX-03 | `session_id` (Unix ms) generated per tab session start, persisted in `chrome.storage.local` | `tab_session_${tabId}` key using existing `setTabStorageKey`; removed in `chrome.tabs.onRemoved` alongside `tab_state_N` etc. |
| ANLX-04 | All GA4 calls exclusively from background service worker via `fetch()` | `analytics.ts` pure module imported only by background; content script NEVER calls GA4 directly |
| ANLX-05 | `host_permissions` for `https://www.google-analytics.com/*` added to manifest.json | Single line addition to existing `host_permissions` array |
</phase_requirements>

## Summary

This phase builds the GA4 plumbing: three new/modified files (`ga-config.ts`, `analytics.ts`, `background/index.ts`) plus a one-line manifest change. No new npm dependencies. The implementation slots cleanly into the existing `tab_*` storage pattern and the existing `onInstalled`/`onStartup`/`onRemoved` lifecycle hooks in the background.

The design constraint that `analytics.ts` must be pure (no Chrome API imports) is the key architectural insight — it means all storage reads (`debug` flag, `ga_client_id`, `tab_session_N`) happen in `background/index.ts`, which passes the resolved values as arguments to `analytics.ts` functions. This makes `analytics.ts` straightforward to unit test with Vitest and a mocked `fetch`.

The two subtleties that require care: (1) `client_id` must be initialized eagerly on both `onInstalled` and `onStartup` because the service worker can die between events; (2) `session_id` must be persisted to storage immediately on generation — not held in module scope — for the same reason.

**Primary recommendation:** Write `analytics.ts` as pure functions that accept all values as arguments; background owns all storage reads and passes results in. Test `analytics.ts` in isolation with `vi.fn()` fetch mock.

## Standard Stack

### Core (no changes)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| fetch() | native | GA4 Measurement Protocol POST | Available in MV3 service workers; no library needed |
| crypto.randomUUID() | native Web Crypto | client_id generation | Available in MV3 service worker global scope |
| chrome.storage.local | browser API | Persist ga_client_id, tab_session_N | Already used; no quota issues |
| Vitest | ~1.x | Unit tests for analytics.ts | Already configured in vitest.config.ts |

### No new dependencies
Zero new npm packages. GA4 integration is a raw HTTP POST.

**Installation:**
```bash
# No new packages — GA4 uses native fetch + crypto
```

## Architecture Patterns

### Recommended Project Structure (new files only)
```
src/
├── shared/
│   ├── ga-config.ts         # NEW: hardcoded measurement_id + api_secret
│   ├── analytics.ts         # NEW: pure GA4 functions, no Chrome API imports
│   └── types.ts             # MODIFIED: add tabSessionKey helper
├── background/
│   └── index.ts             # MODIFIED: eager client_id init, session_id on start, cleanup on remove
└── manifest.json            # MODIFIED: add host_permissions for google-analytics.com
```

### Pattern 1: Pure Analytics Module
**What:** `analytics.ts` takes all values as arguments — no Chrome API calls inside.
**When to use:** Always. This is the architecture contract for this phase.
**Example:**
```typescript
// src/shared/analytics.ts
// Source: architecture decision + official GA4 MP reference

export interface GaConfig {
  measurementId: string;
  apiSecret: string;
  debug: boolean;
}

export function buildPayload(
  clientId: string,
  sessionId: number,
  eventName: string,
  params: Record<string, unknown>
): object {
  return {
    client_id: clientId,
    events: [{
      name: eventName,
      params: {
        session_id: String(sessionId),
        engagement_time_msec: 100,
        ...params,
      },
    }],
  };
}

export function sendEvent(
  config: GaConfig,
  clientId: string,
  sessionId: number,
  eventName: string,
  params: Record<string, unknown>
): void {
  const base = 'https://www.google-analytics.com';
  const path = config.debug ? '/debug/mp/collect' : '/mp/collect';
  const url = `${base}${path}?measurement_id=${config.measurementId}&api_secret=${config.apiSecret}`;
  fetch(url, {
    method: 'POST',
    body: JSON.stringify(buildPayload(clientId, sessionId, eventName, params)),
  }).catch((err) => {
    if (config.debug) console.error('[GA4]', err);
  });
}
```

### Pattern 2: Eager client_id Init in Background
**What:** Generate and persist `ga_client_id` on both `onInstalled` and `onStartup`.
**When to use:** Both hooks required — `onInstalled` runs first install, `onStartup` handles subsequent browser restarts where the key might not be in module scope.
**Example:**
```typescript
// src/background/index.ts — additions

async function initClientId(): Promise<void> {
  const existing = await getTabStorageKey<string>('ga_client_id');
  if (existing) return;
  await setTabStorageKey('ga_client_id', crypto.randomUUID());
}

chrome.runtime.onInstalled.addListener(() => { initClientId(); });
chrome.runtime.onStartup.addListener(() => { initClientId(); });
```

### Pattern 3: session_id Per Tab (tab_* key pattern)
**What:** Persist `tab_session_${tabId}` at session start; remove on tab close.
**When to use:** This phase doesn't fire session_start events (Phase 10), but the storage key and helper must exist.
**Example:**
```typescript
// src/shared/types.ts — addition
export function tabSessionKey(tabId: number): string { return `tab_session_${tabId}`; }

// src/background/index.ts — onRemoved (add to existing cleanup list)
removeTabStorageKeys([
  tabStateKey(tabId),
  tabConfigKey(tabId),
  tabChatKey(tabId),
  tabSessionKey(tabId),  // ADD THIS
]);
```

### Pattern 4: ga-config.ts Hardcoded Config
**What:** Single exported constant, no storage reads.
**When to use:** Always in this phase — credentials are developer-owned, not user-configurable.
**Example:**
```typescript
// src/shared/ga-config.ts — NEW file
// Source: docs/ga4-setup.md

export const GA_CONFIG = {
  measurementId: 'G-XXXXXXXXXX',
  apiSecret: 'xxxxxxxxxxxxxxxxxxxx',
} as const;
```

### Anti-Patterns to Avoid
- **Chrome API in analytics.ts:** Makes the module untestable in Node/jsdom; breaks the purity contract
- **client_id in module scope only:** Service worker terminates between events; module scope is lost; always read from storage
- **session_id in module scope only:** Same termination risk; persist to `tab_session_N` immediately
- **Awaiting GA4 fetch response in hot path:** fire-and-forget only; never block on analytics
- **Using `debug` endpoint as sole testing strategy:** Production endpoint returns 204 even for malformed events; always validate with debug endpoint during development

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTTP POST to GA4 | Custom HTTP client | Native `fetch()` | GA4 MP is a single POST, no SDK needed |
| UUID generation | Custom UUID function | `crypto.randomUUID()` | Web Crypto API available in MV3 SW globally |
| Dynamic string keys in storage | Custom storage wrapper | `getTabStorageKey` / `setTabStorageKey` (existing) | Already handles the `tab_*` pattern used for `ga_client_id` and `tab_session_N` |

**Key insight:** Everything needed is already in the project or in the browser. Zero new abstractions.

## Common Pitfalls

### Pitfall 1: Missing host_permissions → Silent GA4 Failure
**What goes wrong:** `fetch()` to google-analytics.com returns `TypeError: Failed to fetch` with no HTTP status. All GA4 events are dropped with no indication.
**Why it happens:** MV3 blocks all cross-origin requests not listed in `host_permissions`.
**How to avoid:** Add `"https://www.google-analytics.com/*"` to manifest `host_permissions` FIRST, before writing any analytics code.
**Warning signs:** `TypeError: Failed to fetch` in background service worker console.

### Pitfall 2: client_id Regenerated on Service Worker Restart
**What goes wrong:** Every service worker restart creates a new UUID — GA4 sees each restart as a new user.
**Why it happens:** Module-scope variables are lost when the service worker is terminated.
**How to avoid:** Always read `ga_client_id` from `chrome.storage.local`; never rely on module-scope cache alone. Eager init on both `onInstalled` and `onStartup`.
**Warning signs:** GA4 reports show user count growing faster than expected.

### Pitfall 3: session_id Lost on Service Worker Restart Mid-Session
**What goes wrong:** `session_id` held in module scope is lost on SW termination; Phase 10 events get wrong or missing session attribution.
**Why it happens:** Service worker can terminate mid-session (after ~30s idle).
**How to avoid:** Persist `tab_session_${tabId}` to `chrome.storage.local` immediately on generation. Read from storage in Phase 10 event handlers.
**Warning signs:** DebugView shows events with missing `session_id`.

### Pitfall 4: Reserved GA4 Event Names Silently Dropped
**What goes wrong:** Events named `session_start`, `first_visit`, etc. (GA4 reserved) are silently dropped.
**Why it happens:** GA4 Measurement Protocol silently ignores reserved names.
**How to avoid:** Always prefix custom events with `pimb_` (already locked in ANLX-06..09). This phase has no events, but the `analytics.ts` types must support named events correctly.
**Warning signs:** DebugView shows zero events for that event name.

### Pitfall 5: debug Endpoint in Background vs. Page Context
**What goes wrong:** The `debug` flag is read in the background; content script CONTEXT.md says `analytics.ts` reads it per call. Since `analytics.ts` is pure, it must receive the flag as an argument — the background reads it from storage and passes it.
**Why it happens:** Confusion between "analytics.ts reads debug" and "analytics.ts calls chrome.storage". The module receives `debug` as part of `GaConfig` arg, which the background populates from storage.
**How to avoid:** Background reads `debug` flag from storage before calling `sendEvent`; passes it in `GaConfig`.

### Pitfall 6: ga-config.ts vs. StorageSchema
**What goes wrong:** Adding `measurement_id`/`api_secret` to `StorageSchema` when this phase hardcodes them.
**Why it happens:** ARCHITECTURE.md proposes storage-based credentials (for Phase 10's AdminView). This phase hardcodes them in `ga-config.ts` only.
**How to avoid:** Do NOT add GA credentials to `StorageSchema` in this phase. Only add `ga_client_id` as a dynamic string key (like `tab_*`). Storage schema changes for credentials belong in Phase 10.

## Code Examples

### GA4 Measurement Protocol Payload
```typescript
// Source: https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference

// POST https://www.google-analytics.com/mp/collect?measurement_id=G-XXX&api_secret=YYY
// Content-Type: application/json

{
  "client_id": "550e8400-e29b-41d4-a716-446655440000",
  "events": [{
    "name": "pimb_session_start",
    "params": {
      "session_id": "1711000000000",
      "engagement_time_msec": 100,
      "msgs_per_min": 3,
      "variance_pct": 20,
      "mode": "random",
      "active_list_name": "Minha Lista"
    }
  }]
}
```

### Vitest Test Pattern for analytics.ts
```typescript
// src/shared/analytics.test.ts — pattern (no Chrome API mock needed)

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildPayload, sendEvent } from './analytics';

const mockFetch = vi.fn(() => Promise.resolve({ status: 204 }));
vi.stubGlobal('fetch', mockFetch);

const config = { measurementId: 'G-TEST', apiSecret: 'secret', debug: false };

describe('buildPayload', () => {
  it('includes session_id as string', () => {
    const payload = buildPayload('client-uuid', 1711000000000, 'pimb_test', {});
    const event = (payload as { events: { params: Record<string, unknown> }[] }).events[0];
    expect(event.params.session_id).toBe('1711000000000');
  });

  it('includes engagement_time_msec', () => {
    const payload = buildPayload('client-uuid', 1711000000000, 'pimb_test', {});
    const event = (payload as { events: { params: Record<string, unknown> }[] }).events[0];
    expect(event.params.engagement_time_msec).toBeDefined();
  });
});

describe('sendEvent', () => {
  beforeEach(() => mockFetch.mockClear());

  it('POSTs to production endpoint when debug=false', () => {
    sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {});
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/mp/collect'),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('POSTs to debug endpoint when debug=true', () => {
    sendEvent({ ...config, debug: true }, 'uuid', 1711000000000, 'pimb_test', {});
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/debug/mp/collect'),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('is fire-and-forget — does not throw on fetch rejection', async () => {
    mockFetch.mockRejectedValueOnce(new Error('network'));
    expect(() => sendEvent(config, 'uuid', 1711000000000, 'pimb_test', {})).not.toThrow();
  });
});
```

### Existing Storage Helpers (reuse as-is)
```typescript
// Source: src/shared/storage.ts — existing, no changes needed

// For ga_client_id (string key, not in StorageSchema):
await getTabStorageKey<string>('ga_client_id');
await setTabStorageKey('ga_client_id', crypto.randomUUID());

// For tab_session_${tabId}:
await getTabStorageKey<number>(`tab_session_${tabId}`);
await setTabStorageKey(`tab_session_${tabId}`, Date.now());
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| gtag.js loaded from CDN | GA4 Measurement Protocol raw fetch | MV3 (2023) | MV3 bans remote scripts; Measurement Protocol is the only viable path |
| Firebase Analytics SDK | Not usable in service workers | MV3 (2023) | SDK requires `window`/DOM; service workers have neither |
| `navigator.sendBeacon()` | `fetch()` in service worker | MV3 design | Beacon subject to page CSP in content script; SW fetch is cleaner |

**Deprecated/outdated:**
- gtag.js in extensions: banned by MV3 remote code execution policy
- Firebase Analytics SDK: requires DOM, incompatible with service workers

## Open Questions

1. **`session_id` string vs number in GA4**
   - What we know: GA4 payload spec says `string`; community sources (Simo Ahava) recommend Unix timestamp in seconds as string; CONTEXT.md decided `Date.now()` (ms) as storage value
   - What's unclear: Whether GA4 session attribution works correctly with ms vs s granularity
   - Recommendation: Store as `number` internally; serialize to `String(sessionId)` in payload; validate via DebugView at implementation time

2. **`engagement_time_msec` value**
   - What we know: Required for Realtime reports; official docs don't specify minimum
   - What's unclear: Whether a fixed nominal value (100ms) vs delta causes session attribution issues
   - Recommendation: Use fixed 100ms per event (Claude's discretion); validate in DebugView

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ~1.x |
| Config file | `vitest.config.ts` (exists, `environment: 'jsdom'`, `include: ['src/**/*.test.ts']`) |
| Quick run command | `npx vitest run src/shared/analytics.test.ts` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ANLX-01 | ga-config.ts exports measurementId + apiSecret | unit | `npx vitest run src/shared/ga-config.test.ts` | ❌ Wave 0 |
| ANLX-02 | client_id generated once, persisted; not regenerated on second call | unit | `npx vitest run src/background/index.test.ts` | ✅ (extend existing) |
| ANLX-03 | session_id = Date.now() persisted to tab_session_N; removed on tab close | unit | `npx vitest run src/background/index.test.ts` | ✅ (extend existing) |
| ANLX-04 | buildPayload + sendEvent do not import chrome.* | unit | `npx vitest run src/shared/analytics.test.ts` | ❌ Wave 0 |
| ANLX-05 | manifest.json host_permissions includes google-analytics.com | structural | `npx vitest run src/shared/analytics.test.ts` or manual | ❌ Wave 0 (manual ok) |

### Sampling Rate
- **Per task commit:** `npx vitest run src/shared/analytics.test.ts`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/shared/analytics.test.ts` — covers ANLX-04 (`buildPayload`, `sendEvent`, fire-and-forget, endpoint selection)
- [ ] `src/shared/ga-config.test.ts` — minimal: covers ANLX-01 (exports exist and are non-empty strings)
- Background test file already exists at `src/background/index.test.ts` — extend for ANLX-02/ANLX-03

## Sources

### Primary (HIGH confidence)
- [Use Google Analytics 4 — Chrome Extensions](https://developer.chrome.com/docs/extensions/how-to/integrate/google-analytics-4) — client_id strategy, SW routing, host_permissions
- [GA4 Measurement Protocol Reference](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference) — payload schema, reserved names, limits
- [GA4 Measurement Protocol Sending Events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events) — engagement_time_msec + session_id for Realtime
- [GA4 Validating Events](https://developers.google.com/analytics/devguides/collection/protocol/ga4/validating-events) — debug endpoint behavior
- Codebase inspection: `src/shared/storage.ts`, `src/shared/types.ts`, `src/background/index.ts`, `manifest.json`, `vitest.config.ts`
- `.planning/research/SUMMARY.md`, `.planning/research/ARCHITECTURE.md`, `.planning/research/STACK.md`
- `docs/ga4-setup.md` — measurement_id + api_secret format + ga-config.ts usage

### Secondary (MEDIUM confidence)
- [Session Attribution With GA4 Measurement Protocol — Simo Ahava](https://www.simoahava.com/analytics/session-attribution-with-ga4-measurement-protocol/) — session_id strategy, engagement_time_msec semantics
- [DebugView With GA4 Measurement Protocol — Simo Ahava](https://www.simoahava.com/analytics/debugview-with-ga4-measurement-protocol/) — debug endpoint validation

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all native APIs, zero new deps, confirmed by official Chrome GA4 extension tutorial
- Architecture: HIGH — pure module pattern matches existing codebase patterns (`tab_*` storage, fire-and-forget messaging)
- Pitfalls: HIGH (MV3 patterns) / MEDIUM (GA4 session_id format edge case)

**Research date:** 2026-03-20
**Valid until:** 2026-04-20 (GA4 MP API is stable; Chrome MV3 constraints stable since 2023)
