# Feature Landscape

**Domain:** YouTube Live chat automation Chrome Extension
**Researched:** 2026-03-13
**Confidence:** MEDIUM (training data + domain analysis; WebSearch unavailable for verification)

## Table Stakes

Features users expect. Missing = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Message list management (create/edit/delete messages) | Core UX — without this there's nothing to send | Low | Persisted via chrome.storage.local |
| Named lists (multiple lists, switchable) | Users have different contexts (greetings, hype, spam runs) — one flat list is limiting | Med | List CRUD + active list concept |
| Start/stop toggle in popup | User needs immediate control; stopping mid-live is critical | Low | State sync popup ↔ content script |
| Sequential selection mode | Most intuitive — "send these in order, loop" | Low | Index pointer persisted in storage |
| Random selection mode | Avoids repetitive pattern — expected by anyone who's seen a chat bot | Low | Math.random over list |
| Configurable send rate (msgs/min) | Without rate control, sends are either useless-slow or instantly ban-triggering | Low | Converts to interval in ms |
| Random timing variance | Human-like jitter is table stakes — flat interval is obviously a bot | Low | ± variance applied per interval |
| Visual status indicator in popup | User needs to know if it's running or stopped without guessing | Low | Simple running/stopped badge or label |
| Chrome storage persistence | Settings/lists survive extension reload and browser restart | Low | chrome.storage.local |
| Content script DOM injection (YouTube Live chat field) | Core mechanism — extension is useless without this working | High | YouTube chat uses iframe + shadow DOM; fragile to YouTube updates |
| Aggressive rate warning | Prevents accidental account bans — users expect the tool to protect them from themselves | Low | Threshold check on msgs/min config |

## Differentiators

Features that set product apart. Not expected, but valued.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Weighted selection mode | Power users want some messages sent more often (e.g., donation links 3x, hype 1x) | Med | Per-message weight field; weighted random draw |
| Per-list active/inactive toggle | Users running multiple streams want to prep lists without accidentally activating them | Low | Boolean flag per list |
| Message reordering (drag-and-drop or up/down arrows) | Sequential mode becomes much more useful when order is easy to control | Med | Drag-and-drop is Med complexity; arrow buttons are Low |
| Live preview of next message | In sequential/weighted mode, showing what will be sent next reduces anxiety | Low | Read-only display, computed from current state |
| Rate limit indicator (visual gauge) | Color-coded risk level for current msgs/min (green/yellow/red) | Low | Makes the aggressive-rate warning more informative |
| Import/export lists (JSON) | Power users share configs across machines or back up setups | Low | JSON stringify/parse; file download + upload |
| Keyboard shortcut to toggle start/stop | Users switching focus between tabs want hands-free control | Low | chrome.commands API |
| Connection status detection | Content script can signal back "no live chat detected" so popup shows a clear error instead of silently failing | Med | Requires handshake protocol between popup and content script |

## Anti-Features

Features to explicitly NOT build.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Response/reaction to incoming chat messages | Requires reading chat DOM continuously, high fragility, approaches bot-net territory, and is a completely different product | Scope to send-only; mark as v2+ if ever |
| Backend server / account sync | Adds auth, GDPR surface, infra cost — project constraint says local only | Keep everything in chrome.storage.local |
| Twitch / TikTok / Instagram support | Each platform has a different DOM; maintaining cross-platform fragile selectors is a maintenance trap | YouTube Live only in v1 |
| Scheduling by clock time ("send at 8pm") | Niche use case, high complexity, most users just want "start when I click" | Interval-based timing is sufficient |
| Auto-responder / AI-generated messages | Requires external API, rate limits, cost, privacy concerns | Static user-defined messages only |
| Multiple simultaneous active lists | Ambiguous UX (which message from which list?), complicates selection logic | One active list at a time |
| Cloud backup | Out of scope (no backend), adds significant complexity | Export/import JSON as escape hatch |
| Comment on VODs / posts | Different DOM, different use case, dilutes focus | Live chat only |

## Feature Dependencies

```
chrome.storage.local
  → message list management
    → named lists
      → per-list toggle
      → import/export
    → sequential mode (requires ordered list)
    → weighted mode (requires per-message weight field)
    → random mode

content script DOM injection
  → start/stop toggle
    → visual status indicator
    → keyboard shortcut toggle
  → connection status detection
    → "no chat detected" error in popup

configurable send rate
  → timing variance
  → aggressive rate warning
    → rate limit indicator (visual gauge)

message selection mode
  → sequential mode → live preview of next message
  → weighted mode → live preview of next message
```

## MVP Recommendation

Prioritize (all currently in PROJECT.md Active requirements):
1. Message list management + named lists (CRUD via popup)
2. Start/stop toggle + status indicator
3. Sequential, random, weighted selection modes
4. Configurable msgs/min + variance
5. Content script DOM injection (YouTube Live chat)
6. Aggressive rate warning

Defer (differentiators, add after core loop validated):
- Message reordering: validates that sequential mode is actually used
- Live preview of next message: low effort, good UX, safe to add in pass 2
- Import/export: add when users ask for it
- Connection status detection: add when "why isn't it sending?" becomes the #1 support question
- Keyboard shortcut: nice to have, minimal effort, can be bundled cheaply

## Sources

- Domain analysis from PROJECT.md requirements and constraints
- YouTube Live chat DOM behavior: known to use iframe embedding + shadow DOM for chat input field (HIGH confidence — well-documented)
- Chrome MV3 constraints: chrome.storage.local, chrome.runtime.sendMessage, chrome.commands — official Chrome Extension docs (HIGH confidence)
- Weighted random selection pattern: standard algorithm (HIGH confidence)
- WebSearch unavailable during this research session — competitor feature analysis not performed (gap)
