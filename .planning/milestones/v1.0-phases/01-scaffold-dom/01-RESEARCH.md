# Phase 1: Scaffold + DOM - Research

**Researched:** 2026-03-14
**Domain:** Chrome Extension MV3 scaffold, vite build pipeline, YouTube Live chat DOM interaction
**Confidence:** HIGH (MV3 + build tooling), MEDIUM (YouTube DOM selectors — fragile by nature)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- Detection: DOM-based via `#live-chat-message-input` presence (`<yt-live-chat-message-input-renderer id="live-chat-message-input">`), with polling/retry + MutationObserver for SPA nav
- Selector strategy: try-and-error within `yt-live-chat-message-input-renderer`; all selection logic isolated in `selector.ts`
- Prefer semantic attributes (`#live-chat-message-input`, `[contenteditable]`, `id`, aria roles) over obfuscated class names; test fallbacks in priority order
- Popup Phase 1: test button ("Enviar mensagem de teste") + basic connection status ("Ativo" / "Chat não encontrado" / "Erro")
- Error feedback: badge on extension icon + text in popup
- Debug mode: flag that activates verbose logs (selector tried, exact error, iframe status) — hardcoded in Phase 1, storage-backed in Phase 2
- Permissions: `host_permissions: ["*://*.youtube.com/*"]`, `permissions: ["storage", "tabs", "scripting"]`, `all_frames: true`
- Stack: TypeScript + Preact + Tailwind + Vite + vite-plugin-web-extension

### Claude's Discretion

- Polling interval and retry count for DOM detection
- Priority ordering of selector candidates within `yt-live-chat-message-input-renderer`
- Text insertion method: `execCommand('insertText')` vs `InputEvent` — test at runtime, use whichever works

### Deferred Ideas (OUT OF SCOPE)

- None — discussion stayed within Phase 1 scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| SCAF-01 | Extension loads in Chrome as MV3 with correct permissions (storage, tabs, scripting, host YouTube) | manifest.json structure documented; vite-plugin-web-extension handles multi-entry build |
| SCAF-02 | Content script injects into YouTube pages with `all_frames: true` | all_frames behavior confirmed; iframe access via `iframe.contentDocument` (same-origin) |
| SCAF-03 | Popup renders when clicking toolbar icon | standard MV3 `action.default_popup`; Preact + Vite entry documented |
| DOM-01 | Content script finds YouTube Live chat input field | anchor element `#live-chat-message-input` confirmed from user-provided HTML; selector fallback strategy documented |
| DOM-02 | Content script inserts text and triggers submit | execCommand + InputEvent approach documented; send button selector candidates listed |
| DOM-03 | Content script detects absence of chat and reports to popup | polling + MutationObserver pattern for SPA; status message passing via chrome.runtime |
</phase_requirements>

---

## Summary

Phase 1 is a greenfield scaffold + DOM proof-of-concept. The build tooling is well-understood. The user has locked the stack (vite-plugin-web-extension), which is currently at v4.4.5 but entering maintenance mode — its successor WXT is pre-v1.0 and not yet stable, so sticking with vite-plugin-web-extension is the correct call for now.

The MV3 manifest structure is stable and fully documented. The critical risk in this phase is YouTube DOM interaction (DOM-01, DOM-02): YouTube's chat input is a Polymer-backed `contenteditable` div that rejects direct `.value` assignment, and both the exact selector path and the text-insertion method must be validated at runtime against a live stream. The user-provided HTML anchor (`<yt-live-chat-message-input-renderer id="live-chat-message-input">`) is a reliable detection point; the children below it are obfuscated and require try-and-error fallback chains.

The `all_frames: true` + same-origin `iframe.contentDocument` pattern for accessing the YouTube chat iframe from the content script is the correct approach — no cross-origin concerns since the iframe is also on `youtube.com`.

**Primary recommendation:** Build manifest + vite config first, then validate DOM interaction in isolation (selector.ts + sender.ts) before wiring up any popup or message-passing. Fail fast on DOM if it doesn't work.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | ~5.4 | Language | Type-checked chrome.* APIs; catches message shape errors at compile time |
| vite-plugin-web-extension | ~4.4.5 | Multi-entry extension build | Handles popup/content/background entries; more stable than crxjs for production; user locked this choice |
| Preact | ~10.x | Popup UI | 3KB vs React's 45KB; identical JSX API; justified for ~300 lines of popup UI |
| Preact Signals | ~1.x | Popup state | Simple reactivity; avoids useState boilerplate for status/connection state |
| Tailwind CSS | ~3.x | Popup styling | Utility-first; purged CSS; well-worn Vite path |
| @types/chrome | ~0.0.270+ | Chrome API types | TypeScript safety on all chrome.* calls |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Vitest | ~1.x | Unit tests | Pure-function tests (selector priority logic, retry logic); no browser required |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| vite-plugin-web-extension | WXT | WXT is the future (being adopted as successor) but is pre-v1.0 (v0.20.x as of 2026-03) — not stable enough for a new project yet |
| vite-plugin-web-extension | crxjs | crxjs had long beta instability; recently revived (v2.3.0 Dec 2025) but long-term commitment unclear |
| Preact | Vanilla TS | Reasonable; removes 3KB dep; slightly more boilerplate for popup state |
| Tailwind v3 | CSS Modules | Fine alternative; more class-naming overhead |

**Installation:**
```bash
npm create vite@latest pimbalizador -- --template preact-ts
npm install -D vite-plugin-web-extension
npm install -D @types/chrome
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install -D vitest
```

---

## Architecture Patterns

### Recommended Project Structure

```
pimbalizador/
├── manifest.json
├── vite.config.ts
├── tsconfig.json
├── package.json
├── src/
│   ├── popup/
│   │   ├── index.html       # Popup HTML — NO inline scripts (MV3 CSP)
│   │   ├── main.tsx         # Preact entry
│   │   └── App.tsx          # Status display + test send button
│   ├── content/
│   │   ├── index.ts         # Content script entry; sets up observer + polling
│   │   ├── selector.ts      # ALL YouTube DOM selectors (isolated module)
│   │   └── sender.ts        # Text insertion + submit logic
│   ├── background/
│   │   └── index.ts         # Service worker (minimal — badge update only in Phase 1)
│   └── shared/
│       └── messages.ts      # Discriminated union message types (PING, STATUS, SEND_TEST)
```

### Pattern 1: selector.ts as Isolated Selector Module

**What:** All YouTube DOM queries live in one file. Nothing else touches selectors.

**When to use:** Always. This is the primary defense against YouTube selector rot.

```typescript
// src/content/selector.ts
// Source: user-provided HTML + standard DOM API

const ANCHOR = '#live-chat-message-input'; // yt-live-chat-message-input-renderer

// Candidates tried in priority order — semantic first, fragile last
const INPUT_CANDIDATES = [
  '[contenteditable="true"]',
  '#input',
  '[aria-label]',
  'div[contenteditable]',
];

const SEND_CANDIDATES = [
  '#send-button button',
  'yt-button-renderer#send-button button',
  'button[aria-label]',
];

export function findAnchor(doc: Document = document): Element | null {
  return doc.querySelector(ANCHOR);
}

export function findInput(anchor: Element): HTMLElement | null {
  for (const sel of INPUT_CANDIDATES) {
    const el = anchor.querySelector(sel);
    if (el) return el as HTMLElement;
  }
  return null;
}

export function findSendButton(anchor: Element): HTMLElement | null {
  for (const sel of SEND_CANDIDATES) {
    const el = anchor.querySelector(sel);
    if (el) return el as HTMLElement;
  }
  return null;
}
```

### Pattern 2: Iframe Access via contentDocument

**What:** YouTube chat is often served in a same-origin iframe. Access via `iframe.contentDocument`, not `all_frames: true` injection.

**When to use:** When anchor not found in main document.

```typescript
// src/content/selector.ts
export function findAnchorWithIframe(): { anchor: Element; doc: Document } | null {
  // 1. Try main document
  const mainAnchor = findAnchor(document);
  if (mainAnchor) return { anchor: mainAnchor, doc: document };

  // 2. Try iframe (same-origin — both youtube.com)
  const iframe = document.querySelector('iframe#chatframe') as HTMLIFrameElement;
  if (iframe?.contentDocument) {
    const iframeAnchor = findAnchor(iframe.contentDocument);
    if (iframeAnchor) return { anchor: iframeAnchor, doc: iframe.contentDocument };
  }

  return null;
}
```

Note: `all_frames: true` in manifest is still required so the content script is available if YouTube restructures to inject chat differently in the future, but the primary access path is via `iframe.contentDocument` from the top frame.

### Pattern 3: Polling + MutationObserver for SPA Detection

**What:** YouTube is a SPA. Chat elements load asynchronously. Poll for the anchor on load; use MutationObserver to detect SPA navigations.

**When to use:** Content script entry point.

```typescript
// src/content/index.ts
const POLL_INTERVAL_MS = 500;
const POLL_MAX_ATTEMPTS = 20; // 10 seconds total

function pollForChat(attempts = 0): void {
  const result = findAnchorWithIframe();
  if (result) {
    onChatFound(result);
    return;
  }
  if (attempts < POLL_MAX_ATTEMPTS) {
    setTimeout(() => pollForChat(attempts + 1), POLL_INTERVAL_MS);
  } else {
    onChatNotFound();
  }
}

// SPA navigation detection
document.addEventListener('yt-navigate-finish', () => {
  cleanup();
  pollForChat();
});

pollForChat();
```

### Pattern 4: Text Insertion (execCommand primary, InputEvent fallback)

**What:** Two-method approach for contenteditable — runtime test determines which works.

**When to use:** sender.ts, called by test button in Phase 1 and loop in Phase 2.

```typescript
// src/content/sender.ts
export function insertText(el: HTMLElement, text: string): boolean {
  el.focus();

  // Method A: execCommand (deprecated but functional in Chrome as of 2025)
  if (document.execCommand('insertText', false, text)) {
    return true;
  }

  // Method B: InputEvent synthetic dispatch
  el.textContent = text;
  el.dispatchEvent(new InputEvent('input', {
    bubbles: true,
    cancelable: true,
    inputType: 'insertText',
    data: text,
  }));
  return true;
}

export function submitMessage(anchor: Element): boolean {
  const btn = findSendButton(anchor);
  if (btn) {
    btn.click();
    return true;
  }
  // Fallback: Enter keydown on input
  const input = findInput(anchor);
  if (input) {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, bubbles: true }));
    return true;
  }
  return false;
}
```

### Pattern 5: Minimal Message Protocol

**What:** Typed discriminated union for popup ↔ content script communication in Phase 1.

```typescript
// src/shared/messages.ts
export type ToContent =
  | { type: 'PING' }
  | { type: 'SEND_TEST'; text: string };

export type ToPopup =
  | { type: 'PONG' }
  | { type: 'STATUS'; status: 'active' | 'not-found' | 'error'; detail?: string };
```

### Manifest Template

```json
{
  "manifest_version": 3,
  "name": "Pimbalizador",
  "version": "0.1.0",
  "permissions": ["storage", "tabs", "scripting"],
  "host_permissions": ["*://*.youtube.com/*"],
  "action": {
    "default_popup": "popup/index.html",
    "default_icon": "icons/icon48.png"
  },
  "background": {
    "service_worker": "background/index.js",
    "type": "module"
  },
  "content_scripts": [{
    "matches": ["*://*.youtube.com/*"],
    "js": ["content/index.js"],
    "run_at": "document_idle",
    "all_frames": true
  }]
}
```

### Anti-Patterns to Avoid

- **Inline scripts in popup HTML:** MV3 CSP blocks them. All JS must be external files.
- **Setting `textContent` without event dispatch:** YouTube's Polymer framework won't register it; send button stays disabled.
- **Selecting by obfuscated class names:** These break on YouTube deploys. Never use `ytd-` prefixed classes as primary selectors.
- **Putting loop/timer in service worker:** MV3 kills service workers after ~30s. Phase 1 has no loop, but establish the pattern now: no timers in `background/index.ts`.
- **Guard missing for iframe context with `all_frames: true`:** With `all_frames: true`, content script runs in every YouTube frame. Guard with `window.self === window.top` or URL check to avoid running logic in every sub-frame.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Multi-entry extension build | Custom webpack/rollup config | vite-plugin-web-extension | Handles manifest entries, CSP-safe output, watch mode |
| MV3 manifest typing | Manual JSON | vite-plugin-web-extension manifest option | Plugin validates and transforms manifest as part of build |
| Chrome API TypeScript types | Manual type defs | @types/chrome | Official types, updated with Chrome releases |

**Key insight:** The extension build pipeline has genuine gotchas (CSP in dev mode, multi-entry output, manifest transformation). Using vite-plugin-web-extension eliminates all of them.

---

## Common Pitfalls

### Pitfall 1: YouTube contenteditable rejects direct assignment

**What goes wrong:** `element.value = text` or `element.textContent = text` with no event dispatch — YouTube Polymer state doesn't update, send button stays disabled.

**Why it happens:** Polymer manages state via event listeners, not DOM property observation.

**How to avoid:** Always use `execCommand('insertText')` first; synthetic `InputEvent` as fallback. Always `focus()` before inserting.

**Warning signs:** Text appears in input visually but send button remains greyed out, or text doesn't appear at all.

### Pitfall 2: Chat input not found (iframe boundary)

**What goes wrong:** `document.querySelector('#live-chat-message-input')` returns null in top frame because chat lives in `iframe#chatframe`.

**Why it happens:** YouTube renders chat in a child iframe. Content script in top frame doesn't see it without explicit iframe access.

**How to avoid:** Always try `iframe.contentDocument` fallback in `findAnchorWithIframe()`. Both frames are same-origin (`youtube.com`), so no CORS issue.

**Warning signs:** Selector returns null even on a confirmed live page with chat visible.

### Pitfall 3: `all_frames: true` runs content script in every sub-frame

**What goes wrong:** Content script runs in advertising iframes, analytics iframes, etc. on YouTube — wasted execution, potential errors.

**Why it happens:** `all_frames: true` is a broadcast.

**How to avoid:** Guard at top of content script:
```typescript
if (window.self !== window.top && !window.location.pathname.startsWith('/live_chat')) {
  // Not the frame we want — exit early
  throw undefined;
}
```

**Warning signs:** Console errors from unexpected frames, multiple STATUS messages arriving at popup.

### Pitfall 4: SPA navigation leaves stale state

**What goes wrong:** User navigates from a live page to a non-live page; content script still holds a reference to the old anchor and reports "active".

**Why it happens:** YouTube SPA navigation doesn't reload the page or re-inject the content script.

**How to avoid:** Listen for `yt-navigate-finish`, clear state, re-poll.

**Warning signs:** Popup shows "Ativo" after navigating away from a live.

### Pitfall 5: Under-declared permissions

**What goes wrong:** Omitting `"tabs"` causes `chrome.tabs.query` to fail. Omitting `"scripting"` blocks programmatic injection for users who had YouTube open before installing the extension.

**How to avoid:** Declare all four: `storage`, `tabs`, `scripting`, plus `host_permissions`.

**Warning signs:** Permissions errors in service worker DevTools console; `chrome.tabs.query` returns undefined.

### Pitfall 6: Popup sends message before content script ready

**What goes wrong:** User opens popup immediately after navigating to YouTube; content script hasn't found the anchor yet; PING gets no response.

**How to avoid:** Content script should report STATUS proactively when it finds (or fails to find) the anchor. Popup reads STATUS from storage or listens via `chrome.runtime.onMessage`. Wrap `sendMessage` in try/catch.

---

## Code Examples

### vite.config.ts for Extension

```typescript
// Source: https://vite-plugin-web-extension.aklinker1.io/
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import webExtension from 'vite-plugin-web-extension';

export default defineConfig({
  plugins: [
    preact(),
    webExtension({
      manifest: () => ({
        ...require('./manifest.json'),
      }),
    }),
  ],
});
```

### Badge Update from Service Worker

```typescript
// src/background/index.ts
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'STATUS') {
    const text = msg.status === 'active' ? 'ON' : msg.status === 'not-found' ? '?' : '!';
    const color = msg.status === 'active' ? '#22c55e' : msg.status === 'not-found' ? '#f59e0b' : '#ef4444';
    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color });
  }
});
```

### Popup Test Button (Preact)

```tsx
// src/popup/App.tsx
import { signal } from '@preact/signals';

const status = signal<'active' | 'not-found' | 'error' | 'unknown'>('unknown');

export function App() {
  async function sendTest() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'SEND_TEST', text: 'Teste pimbalizador' });
    } catch {
      status.value = 'error';
    }
  }

  return (
    <div class="p-4 w-64">
      <p>Status: {status.value}</p>
      <button onClick={sendTest}>Enviar mensagem de teste</button>
    </div>
  );
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| crxjs (beta) | WXT (recommended) / vite-plugin-web-extension (stable) | 2025 | WXT is now the community standard but pre-v1.0; vite-plugin-web-extension v4.4.5 is still the safe production choice |
| vite-plugin-web-extension as long-term choice | WXT as successor | Mid-2025 | Plugin entering maintenance mode; plan migration to WXT post-v1.0 in future phases |

**Deprecated/outdated:**

- `document.execCommand()`: Deprecated per W3C spec, but still functional in Chrome content scripts as of mid-2025. Use it as primary method with `InputEvent` fallback. Verify at implementation time.
- MV2 persistent background pages: Replaced by MV3 service workers. Do not reference MV2 patterns.

---

## Open Questions

1. **execCommand vs InputEvent at runtime**
   - What we know: Both approaches are documented; execCommand is deprecated but functional as of mid-2025
   - What's unclear: Which method actually works on current YouTube chat as of March 2026
   - Recommendation: Phase 1 implementation task must test both against a live stream and document which works; update sender.ts accordingly

2. **`yt-navigate-finish` reliability**
   - What we know: Community-documented SPA event, not an official YouTube API
   - What's unclear: Whether it still fires reliably after YouTube's 2025-2026 updates
   - Recommendation: Implement as primary SPA detection; add URL-polling fallback (`chrome.webNavigation` from service worker) if `yt-navigate-finish` proves unreliable

3. **YouTube chat iframe structure in 2026**
   - What we know: Chat was in `iframe#chatframe` as of mid-2025; user-provided anchor element confirms `yt-live-chat-message-input-renderer` is still the wrapper
   - What's unclear: Whether the iframe still exists or if YouTube moved chat to main frame in current layout
   - Recommendation: Test against a live stream in Phase 1 before committing to iframe access path

---

## Validation Architecture

`nyquist_validation: true` — include full section.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ~1.x |
| Config file | `vitest.config.ts` (or inline in `vite.config.ts`) — Wave 0 creation required |
| Quick run command | `npx vitest run` |
| Full suite command | `npx vitest run --reporter=verbose` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCAF-01 | Extension loads with correct permissions in Chrome | manual-only | — see note | ❌ Wave 0 |
| SCAF-02 | Content script injects into YouTube with `all_frames: true` | manual-only | — see note | ❌ Wave 0 |
| SCAF-03 | Popup renders when clicking toolbar icon | manual-only | — see note | ❌ Wave 0 |
| DOM-01 | `findAnchorWithIframe()` returns non-null on live page | unit (pure selector logic) | `npx vitest run src/content/selector.test.ts` | ❌ Wave 0 |
| DOM-01 | `findInput()` returns non-null element when anchor provided | unit | `npx vitest run src/content/selector.test.ts` | ❌ Wave 0 |
| DOM-02 | `insertText()` dispatches correct events on mock element | unit | `npx vitest run src/content/sender.test.ts` | ❌ Wave 0 |
| DOM-02 | Full send flow (focus → insert → submit) on mock DOM | unit | `npx vitest run src/content/sender.test.ts` | ❌ Wave 0 |
| DOM-03 | Polling exhausts retries and calls `onChatNotFound` | unit | `npx vitest run src/content/index.test.ts` | ❌ Wave 0 |

**Manual-only justification for SCAF-01/02/03:** Chrome extension loading, content script injection, and popup rendering require a real browser with extension runtime — no headless unit test environment can validate these. Manual verification via Chrome DevTools is the accepted approach.

**Note on DOM-01/02/03 unit tests:** These test pure logic (selector priority ordering, event dispatch on mock elements, retry counter behavior) using JSDOM or mock DOM in Vitest. They do NOT validate that current YouTube selectors still work — that requires manual testing against a live stream.

### Sampling Rate

- **Per task commit:** `npx vitest run`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** All unit tests green + manual verification checklist below before `/gsd:verify-work`

### Manual Verification Checklist (Phase Gate)

Before calling phase complete, verify manually in Chrome with a YouTube Live tab open:

- [ ] Extension installs without errors in `chrome://extensions`
- [ ] Popup renders when clicking toolbar icon
- [ ] DevTools → Sources shows content script injected in YouTube tab
- [ ] DevTools Console (YouTube tab) shows content script log on load
- [ ] Popup test button triggers a message to content script (check DevTools network/console)
- [ ] Hardcoded test message appears in YouTube Live chat input
- [ ] Pressing send (or auto-submit) posts the message
- [ ] Navigating away from live shows "Chat não encontrado" in popup
- [ ] Badge icon updates to reflect connection status

### Wave 0 Gaps

- [ ] `src/content/selector.test.ts` — covers DOM-01 (findAnchorWithIframe, findInput, findSendButton with mock DOM)
- [ ] `src/content/sender.test.ts` — covers DOM-02 (insertText event dispatch, submitMessage fallback)
- [ ] `src/content/index.test.ts` — covers DOM-03 (polling exhaustion → onChatNotFound, MutationObserver setup)
- [ ] `vitest.config.ts` — base config with jsdom environment
- [ ] Framework install: `npm install -D vitest jsdom @vitest/coverage-v8`

---

## Sources

### Primary (HIGH confidence)

- Chrome Developers — Manifest V3 content scripts / all_frames: https://developer.chrome.com/docs/extensions/reference/manifest/content-scripts
- Chrome Developers — MV3 permissions: https://developer.chrome.com/docs/extensions/mv3/intro/
- vite-plugin-web-extension GitHub (aklinker1) — v4.4.5, maintenance mode confirmed: https://github.com/aklinker1/vite-plugin-web-extension

### Secondary (MEDIUM confidence)

- WXT framework — v0.20.x, pre-v1.0, community-recommended successor to vite-plugin-web-extension: https://wxt.dev/
- 2025 extension framework comparison (WXT vs Plasmo vs crxjs): https://redreamality.com/blog/the-2025-state-of-browser-extension-frameworks-a-comparative-analysis-of-plasmo-wxt-and-crxjs/
- YouTube DOM structure (user-provided HTML + training data on Polymer contenteditable pattern)

### Tertiary (LOW confidence — verify at implementation)

- `document.execCommand('insertText')` functional status in current Chrome — training data as of Aug 2025; verify at runtime
- `yt-navigate-finish` SPA event — community-documented, not official YouTube API; validate in testing
- Current YouTube chat iframe vs main-frame structure — must verify against live stream

---

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH — versions verified; vite-plugin-web-extension v4.4.5 confirmed live
- Architecture: HIGH — MV3 patterns are stable and well-documented
- Pitfalls: HIGH (MV3) / MEDIUM (YouTube DOM) — YouTube DOM fragility is inherent, not resolvable by research

**Research date:** 2026-03-14
**Valid until:** Stack findings stable for ~90 days; YouTube DOM findings should be re-validated at each implementation session
