# Technology Stack

**Project:** Pimbalizador — Chrome Extension MV3, YouTube Live chat automation
**Researched:** 2026-03-13
**Confidence note:** Web search and WebFetch tools were unavailable during this session. All findings are from training data (cutoff August 2025). Confidence levels reflect this constraint. Verify versions with npm before installing.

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
| @crxjs/vite-plugin | ~2.x (beta) | Chrome Extension Vite integration | Handles manifest.json as Vite entry, injects HMR into content scripts during dev, auto-reloads extension on file change. Alternative to manual watch scripts. |
| vite-plugin-web-extension | ~3.x | Alt to crxjs | More stable than crxjs if crxjs beta is too unstable; handles multi-entry bundling without the HMR magic |

**Decision:** Use `vite-plugin-web-extension` over `@crxjs/vite-plugin`. As of mid-2025, crxjs v2 has been in beta for a long time with infrequent updates; `vite-plugin-web-extension` is more actively maintained and production-stable. HMR in content scripts is a nice-to-have, not critical for this project size.

### UI (Popup)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Preact | ~10.x | Popup UI framework | Identical API to React, 3KB vs 45KB. Popup HTML is a small single-page view — no need for React's weight. Bundle size matters: extensions have a 128MB total limit but smaller = faster popup open time. |
| Preact signals | ~1.x | State management | Built-in reactivity for Preact; simpler than useState chains for popup state (active/inactive, current config, rate warning flag) |

**Alternative rejected:** React — functionally identical DX but 15x larger. For a popup that's ~300 lines of UI, the tradeoff is unjustified.

**Alternative rejected:** Vue/Svelte — fine options but Preact gives React-compatible JSX which is the most documented ecosystem for extension popups.

**Alternative rejected:** Vanilla JS — viable given popup simplicity, but TypeScript + Preact gives type-checked component boundaries with minimal overhead. Recommended if team prefers zero framework.

### Styling (Popup)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| Tailwind CSS | ~3.x | Utility CSS | No class naming overhead, purges unused styles to near-zero CSS bundle, works well with Vite. Popup is small enough that a CSS-in-JS solution would be overkill. |

**Alternative rejected:** CSS Modules — fine but more boilerplate. Tailwind v3 + Vite is a well-worn path for extension popups.

### Storage

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| chrome.storage.local | browser API | Persist lists, configs, state | Native to MV3, async, survives service worker restarts. No wrapper library needed — the raw API is simple enough. |

**Do NOT use:** `localStorage` — not accessible from service workers (background). `chrome.storage.sync` — has tight quota limits (8KB per item, 100KB total); user's phrase lists could exceed this.

### Messaging

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| chrome.runtime.sendMessage / chrome.tabs.sendMessage | browser API | Popup ↔ content script comms | Native MV3 API, no wrapper needed. Typed with `@types/chrome`. |

**Pattern:** Define a discriminated union type for all message shapes in a shared `messages.ts` file. Both popup and content script import from it. Eliminates runtime shape errors.

### Type Definitions

| Library | Version | Purpose |
|---------|---------|---------|
| @types/chrome | ~0.0.270+ | TypeScript types for all chrome.* APIs |

### Testing

| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| Vitest | ~1.x | Unit tests | Same config as Vite, zero additional setup. Test timing logic, selection algorithms (random/weighted/sequential) in isolation — no browser needed for pure functions. |

**Do NOT add:** Playwright/Puppeteer for extension testing at project start. Extension E2E testing is complex (requires special CDP flags, flaky). Defer until core logic is stable.

---

## MV3 Constraints and Implications

### Service Worker Background (not persistent page)

MV3 background scripts run as service workers, not persistent background pages.

- **Implication:** Service worker can be killed by Chrome at any time when idle. Any in-memory timer (`setInterval`) for scheduling comment sends CANNOT live in the background service worker — it will be killed and the timer lost.
- **Solution:** The scheduling loop (`setInterval` for sending messages) must live in the **content script**, not the background. Content scripts are tied to the tab's lifetime, not the service worker. As long as the YouTube tab is open, the content script persists.
- Popup sends a "start" message → content script starts the interval. Popup sends "stop" → content script clears it.

### Content Security Policy (CSP)

MV3 enforces strict CSP. No `eval()`, no inline scripts in HTML files.

- Vite's default dev mode injects inline scripts — `vite-plugin-web-extension` handles this for extension HTML files.
- No external CDN scripts in popup HTML.

### Host Permissions

manifest.json must declare `"host_permissions": ["*://www.youtube.com/*"]` for the content script to inject into YouTube Live pages and for `chrome.tabs.sendMessage` to work cross-origin.

### No Remote Code Execution

Cannot load scripts from remote URLs at runtime. All logic must be bundled.

### Permissions to Declare

```json
{
  "permissions": ["storage", "tabs", "activeTab"],
  "host_permissions": ["*://www.youtube.com/*"]
}
```

`tabs` is needed for `chrome.tabs.sendMessage`. `activeTab` alone is insufficient for programmatic injection.

---

## YouTube Live Chat DOM Interaction

No library — pure DOM manipulation in the content script.

YouTube Live chat uses a custom element (`yt-live-chat-text-input-field-renderer`) backed by a `contenteditable` div, not a standard `<input>` or `<textarea>`.

**Sending a message requires:**
1. Find the `contenteditable` div inside the chat input area.
2. Focus it.
3. Simulate typing by dispatching `input` events (setting `textContent` directly often bypasses YouTube's internal state).
4. Find the send button and click it, OR dispatch a keyboard event (`Enter`).

**Correct approach for contenteditable:**
```typescript
// Set text via execCommand or direct manipulation + event dispatch
element.focus();
document.execCommand('insertText', false, message); // deprecated but still works in Chrome for contenteditable
// Then dispatch Enter keydown on the element or click the send button
```

**Fragility warning:** YouTube updates their DOM frequently. The content script selector logic should be isolated in a single `chatDom.ts` module so updates only touch one file. This is a HIGH pitfall area — see PITFALLS.md.

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Bundler | Vite + vite-plugin-web-extension | Webpack + webpack-target-web-extension | webpack config is significantly more verbose; Vite ecosystem is now dominant |
| UI Framework | Preact | React | 15x larger bundle, identical API |
| UI Framework | Preact | Vanilla JS | Reasonable alternative if simplicity preferred; adds ~3KB for marginal benefit in this project size |
| Styling | Tailwind CSS v3 | CSS Modules | More boilerplate for same outcome |
| Background scheduling | Content script setInterval | Background service worker alarm | chrome.alarms minimum interval is 1 minute (MV3); user needs msgs/min control which requires sub-minute precision |
| Storage | chrome.storage.local | chrome.storage.sync | sync has 8KB/item quota — phrase lists will exceed it |
| State sync popup↔content | Message passing | chrome.storage as event bus | Message passing is lower latency for start/stop commands; storage-as-bus adds polling or onChanged listener complexity |

**Note on chrome.alarms:** MV3 `chrome.alarms` has a minimum 1-minute interval. Since users configure messages-per-minute with sub-minute intervals (e.g., 3 msgs/min = 20s between sends), alarms cannot be used for scheduling. The content script `setInterval` approach is correct.

---

## Project Structure

```
pimbalizador/
├── manifest.json
├── vite.config.ts
├── src/
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.tsx          # Preact entry
│   │   └── App.tsx
│   ├── content/
│   │   ├── index.ts          # Content script entry
│   │   ├── scheduler.ts      # setInterval timing logic
│   │   ├── selector.ts       # YouTube DOM selectors (isolated)
│   │   └── sender.ts         # DOM interaction to send message
│   ├── background/
│   │   └── index.ts          # Service worker (minimal — only relay if needed)
│   └── shared/
│       ├── messages.ts        # Discriminated union for all message types
│       ├── storage.ts         # chrome.storage typed wrappers
│       └── types.ts           # Shared domain types (PhraseList, Config, etc.)
├── tsconfig.json
└── package.json
```

---

## Installation

```bash
# Init
npm create vite@latest pimbalizador -- --template preact-ts

# Extension tooling
npm install -D vite-plugin-web-extension

# Types
npm install -D @types/chrome

# Styling
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# Testing
npm install -D vitest
```

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| MV3 constraints (service worker, CSP, alarms) | HIGH | Well-documented, stable since 2023 |
| chrome.storage.local vs sync tradeoffs | HIGH | Quota numbers are official API docs |
| Vite as bundler choice | HIGH | Industry standard as of 2024-2025 |
| vite-plugin-web-extension over crxjs | MEDIUM | Based on community status as of Aug 2025; verify current maintenance status on GitHub |
| Preact vs React | HIGH | Bundle size difference is factual; API parity is well established |
| YouTube contenteditable DOM approach | MEDIUM | execCommand is deprecated but functional in Chrome; YouTube may change DOM at any time — verify selectors against live page |
| @crxjs/vite-plugin beta stability | LOW | Status may have changed; check GitHub issues before choosing |

---

## Sources

- Chrome Developers — Manifest V3 overview: https://developer.chrome.com/docs/extensions/mv3/intro/
- Chrome Developers — Service workers in extensions: https://developer.chrome.com/docs/extensions/mv3/service_workers/
- Chrome Developers — chrome.storage API: https://developer.chrome.com/docs/extensions/reference/storage/
- Chrome Developers — chrome.alarms API (minimum interval note): https://developer.chrome.com/docs/extensions/reference/alarms/
- vite-plugin-web-extension: https://vite-plugin-web-extension.aklinker1.io/
- crxjs GitHub: https://github.com/crxjs/chrome-extension-tools
- Preact: https://preactjs.com/
- NOTE: All URLs are from training data. Not verified live due to tool restrictions in this session.
