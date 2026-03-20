# Feature Landscape

**Domain:** GA4 Measurement Protocol analytics for YouTube Live chat automation Chrome Extension
**Researched:** 2026-03-20
**Overall confidence:** HIGH (official GA4 docs, Chrome for Developers docs, multiple corroborating sources)

---

## Table Stakes

Features that must exist for analytics to be useful. Missing = data is incomplete, misleading, or invisible in GA4 reports.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| `client_id` persisted in chrome.storage.local | GA4 requires a stable device/user identifier; without it every event is from a new "user" | Low | Generate once as UUID, persist forever; never regenerate on reinstall |
| `session_id` per automation run | GA4 won't show events in Realtime or standard reports without it; session = start→stop pair | Low | `Date.now()` at session_start; passed in params of every subsequent event in that run |
| `engagement_time_msec` in every event params | Required for user activity to appear in Realtime and engagement reports | Low | Milliseconds since last event in session; reset counter after each send |
| `session_start` event | Marks the beginning of an automation run; anchors all derived duration math | Low | Fire when user clicks Start |
| `session_end` event | Closes the analytics loop; total duration calculable from start→end | Low | Fire when user clicks Stop or tab closes; include `duration_ms` param |
| `message_sent` event | Core action event — without it the tool's primary behavior is untracked | Low | Fire after each successful DOM injection + send |
| `error` event | Errors are silent without explicit tracking; debugging without this is guesswork | Low | Fire on DOM injection failure, storage failure, config missing |
| HTTP POST to `https://www.google-analytics.com/mp/collect` | Correct GA4 Measurement Protocol endpoint; other endpoints don't work | Low | Query params: `measurement_id`, `api_secret` |
| Config snapshot at session start | Knowing which settings produced a session is critical for interpreting other events | Low | Attach as params to `session_start` or send dedicated `config_snapshot` event |

## Differentiators

Features that make the analytics meaningfully more useful than a minimal implementation.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Message content in `message_sent` params | Enables analysis of which messages were actually sent vs configured; identifies dead messages | Low | `message_text` param; truncate to 100 chars (GA4 param value limit) |
| `messages_per_minute` and `variance_pct` in config snapshot | Lets you correlate send rate config with session duration (are aggressive configs shorter?) | Low | Numeric params; attach to `session_start` |
| `selection_mode` param on `session_start` | Identifies which mode (random/sequential/weighted) correlates with session outcomes | Low | Enum string: `random` / `sequential` / `weighted` |
| `message_index` param on `message_sent` | In sequential mode, reveals which position in the list is most/least sent | Low | Int; only meaningful in sequential mode, send `0` otherwise |
| `active_list_name` on `session_start` | Identifies which list was active; enables per-list analytics | Low | String; truncate to 100 chars |
| `error_type` param on `error` | Categorizes errors (dom_not_found, send_failed, storage_error) for targeted debugging | Low | Enum string |
| `duration_ms` on `session_end` | Directly readable session length without BigQuery delta math | Low | `Date.now() - sessionStartTime` at stop |
| AdminView for `measurement_id` + `api_secret` | Users control their own GA4 property; no shared analytics bucket | Med | Store in chrome.storage.local; validate format before save |
| Validation endpoint before saving credentials | Catches wrong measurement_id/api_secret immediately; avoids silent data loss | Low | POST to GA4 validation server: `https://www.google-analytics.com/debug/mp/collect` |

## Anti-Features

Events or patterns to explicitly NOT implement.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Full message content without truncation | GA4 param values max 100 chars; silently drops or truncates server-side unpredictably | Truncate to 96 chars + `…` before sending |
| Using reserved param name prefixes (`ga_`, `google_`, `firebase_`, `gtag.`, `_`) | Silently rejected by GA4; data is lost, no error returned | Use plain snake_case names like `error_type`, `session_id`, `duration_ms` |
| Bundling all config into one giant param string | Hits 100-char value limit; opaque in GA4 UI | Use separate params per config dimension |
| Sending >25 params per event | GA4 hard limit; extra params silently dropped | Keep param count per event ≤ 20 to leave headroom |
| Sending >25 events per Measurement Protocol request | GA4 payload limit; excess events dropped | Send one event per request for this use case (low volume) |
| Payload > 8192 bytes | GA4 discards entire hit silently | Keep events small; don't embed full list contents |
| Relying on GA4 Realtime reports without `session_id` + `engagement_time_msec` | Events will be collected but invisible in Realtime and engagement metrics | Always include both in every event's params |
| Generating a new `client_id` each session | Makes each session look like a new user; user counts meaningless | Generate once, persist to chrome.storage.local permanently |
| Using Universal Analytics event schema (`ec`, `ea`, `el`) | UA is dead; these params are ignored by GA4 | Use GA4 Measurement Protocol schema only |
| Firing analytics from content script directly | Content scripts can't reliably fire outbound fetch to non-YouTube origins without host_permissions; creates CSP complexity | Route all analytics through background service worker or popup |

## Feature Dependencies

```
chrome.storage.local
  → client_id (persisted UUID)
  → measurement_id + api_secret (AdminView config)
    → all analytics events (no credentials = no send)

session_start event
  → session_id (generated at start, reused for all events in run)
    → engagement_time_msec tracking (delta since last event)
    → session_end event (carries session_id + duration_ms)
    → message_sent event (carries session_id)
    → error event (carries session_id)

config_snapshot (embedded in session_start params)
  → messages_per_minute
  → variance_pct
  → selection_mode
  → active_list_name
```

## Event Schema Reference

### `session_start`
```
name: "session_start"
params:
  session_id:          string  // Date.now() as string
  engagement_time_msec: number // 1 (first event in session)
  messages_per_minute: number
  variance_pct:        number
  selection_mode:      string  // "random" | "sequential" | "weighted"
  active_list_name:    string  // truncate to 100 chars
  list_size:           number  // message count in active list
```

### `session_end`
```
name: "session_end"
params:
  session_id:          string
  engagement_time_msec: number // delta since last event
  duration_ms:         number  // Date.now() - session start time
  messages_sent_count: number  // total messages sent this session
```

### `message_sent`
```
name: "message_sent"
params:
  session_id:          string
  engagement_time_msec: number
  message_text:        string  // truncated to 96 chars + "…" if longer
  message_index:       number  // position in list (sequential mode); 0 otherwise
  selection_mode:      string  // redundant but useful for filtering without join
```

### `error`
```
name: "error"
params:
  session_id:          string  // empty string if error before session start
  engagement_time_msec: number
  error_type:          string  // "dom_not_found" | "send_failed" | "storage_error" | "config_missing"
  error_message:       string  // truncated to 100 chars; no PII
```

### `config_saved` (optional differentiator)
```
name: "config_saved"
params:
  engagement_time_msec: number
  messages_per_minute: number
  variance_pct:        number
  selection_mode:      string
```

## MVP Recommendation

Prioritize (required for milestone v1.1):
1. `client_id` persistence + `session_id` generation strategy
2. `session_start` + `session_end` with config snapshot params
3. `message_sent` with `message_text` (truncated) and `session_id`
4. `error` event with `error_type`
5. `engagement_time_msec` in every event (required for reports)
6. AdminView for `measurement_id` + `api_secret`

Defer:
- `config_saved` event: low signal, session_start already captures config at run time
- Validation endpoint call: nice UX, add after core flow verified working
- `message_index` tracking in weighted mode: ambiguous semantics, skip unless sequential mode is confirmed primary use

## Sources

- [Use Google Analytics 4 | Chrome Extensions | Chrome for Developers](https://developer.chrome.com/docs/extensions/how-to/integrate/google-analytics-4) — client_id strategy, session_id 30min timeout pattern, service worker routing (HIGH confidence)
- [Measurement Protocol reference | Google Analytics | Google for Developers](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference) — reserved prefixes, payload limits, param constraints (HIGH confidence)
- [Send Measurement Protocol events to Google Analytics](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events) — engagement_time_msec + session_id required for Realtime (HIGH confidence)
- [Session Attribution With GA4 Measurement Protocol | Simo Ahava](https://www.simoahava.com/analytics/session-attribution-with-ga4-measurement-protocol/) — session_id strategy, engagement_time_msec semantics (MEDIUM confidence — community expert, not official)
- [GA4 Event Collection Limits | Google Analytics Help](https://support.google.com/analytics/answer/9267744?hl=en) — 25 events/request, 25 params/event, 8192 byte limit, 100-char value limit (HIGH confidence)
