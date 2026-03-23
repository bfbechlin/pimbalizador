# Pimbalizador — Context for Claude

Chrome extension (MV3) that automates sending messages to YouTube Live chat. User configures message lists, timing, and mode via popup; content script executes the sends.

**UI language:** PT-BR — all user-visible text must be in Portuguese (Brazil).

## Stack

- **Runtime:** Chrome Extension MV3
- **Frontend:** Preact + Preact Signals + Tailwind v4
- **Build:** Vite + vite-plugin-web-extension
- **Tests:** Vitest + jsdom (111 tests)
- **Lint/Format:** ESLint (flat config) + Prettier

## Architecture

```
src/
  content/        # Content script: DOM interaction, send loop (runs in YouTube tab)
    index.ts      # Entry, message listener, tab state init
    loop.ts       # Send loop, slow-mode handling, scheduling
    selector.ts   # YouTube chat DOM selectors
    sender.ts     # Executes the actual send via DOM
  background/
    index.ts      # Service worker: GA4 analytics via Measurement Protocol, tab lifecycle
  popup/
    App.tsx       # Tab navigation (Controle / Mensagens / Admin)
    state.ts      # All Preact Signals state + chrome.storage sync
    views/
      ControlView.tsx    # Bot controls, config, next-message preview
      MensagensView.tsx  # List/message management, import/export
      AdminView.tsx      # GA4 credentials (admin-only)
    components/
      MessageRow.tsx     # Single message item (textarea, reorder, delete)
      ModeDropdown.tsx   # Selection mode picker
      StepperInput.tsx   # +/− numeric input
  shared/
    types.ts      # Shared types (MessageItem, SendConfig, etc.)
    messages.ts   # Chrome message type definitions
    messaging.ts  # sendToContent / sendToBackground helpers
    storage.ts    # chrome.storage.local helpers + schema
    analytics.ts  # GA4 Measurement Protocol (zero imports, pure)
    ga-config.ts  # GA4 measurement_id + api_secret (hardcoded — tech debt)
```

**Key constraint:** The send loop lives in the content script, not the service worker — MV3 service workers terminate after 30s of inactivity, which would break the loop.

**State model:** Lists are global (chrome.storage); config and run state are per-tab (`tab_config_${tabId}`, `tab_state_${tabId}`).

**Analytics:** Content script sends `ANALYTICS_EVENT` message to background; background fires GA4 Measurement Protocol. Content script never calls `fetch()` directly.

## Important files

| File | Purpose |
|------|---------|
| `manifest.json` | Extension version, permissions, entry points |
| `src/popup/state.ts` | Single source of truth for popup state |
| `src/shared/types.ts` | Core types used across all layers |
| `src/shared/ga-config.ts` | GA4 credentials (hardcoded — known tech debt) |
| `docs/guia.md` | PT-BR user guide (screenshots referenced) |
| `docs/release-*.md` | Release notes per version (bilingual EN + PT-BR) |
| `.planning/PROJECT.md` | Project goals, requirements, key decisions |
| `.planning/ROADMAP.md` | Milestone and phase history |

## Release process

When creating a release:

1. **Bump version** in `manifest.json` → `"version"` field (semver: `1.0.x` for patches, `1.x.0` for features)
2. **Create release notes** at `docs/release-<version>.md` following the bilingual format:
   - English section first (title, summary line, `### Changes` bullet list)
   - `---` separator
   - Portuguese section (same structure, `### Alterações`)
   - See `docs/release-1.0.md` and `docs/release-1.0.1.md` as reference
3. **Build** `npm run build` and verify `dist/` is clean
4. **Package** `npm run package:zip` → generates `pimbalizador.zip` for distribution

## Commands

```bash
npm run dev          # Vite dev build (watch)
npm run build        # Production build → dist/
npm run test         # Run all tests
npm run lint         # ESLint on src/
npm run format       # Prettier on src/
npm run package:zip  # build + zip → pimbalizador.zip
```
