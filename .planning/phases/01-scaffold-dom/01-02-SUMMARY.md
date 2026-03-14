---
phase: 01-scaffold-dom
plan: "02"
subsystem: content
tags: [dom, youtube, content-script, vitest, tdd]

requires:
  - phase: 01-scaffold-dom/01-01
    provides: messages.ts contract, vitest stubs, build pipeline

provides:
  - YouTube DOM selector module (findAnchor, findAnchorWithIframe, findInput, findSendButton)
  - Text insertion + submit logic (insertText with execCommand/InputEvent fallback, submitMessage)
  - Content script entry (frame guard, polling, SPA yt-navigate-finish observer, message handler)

affects: [02-loop]

tech-stack:
  added: []
  patterns:
    - TDD with JSDOM mocks — Object.defineProperty not needed; iframe.contentDocument works natively in JSDOM
    - vi.fn() assigned directly to document.execCommand (not vi.spyOn) because JSDOM does not define the property
    - vite root: src — required so vite-plugin-web-extension resolves popup/index.html correctly

key-files:
  created:
    - src/content/selector.ts
    - src/content/sender.ts
    - src/content/index.ts
    - src/content/selector.test.ts
    - src/content/sender.test.ts
    - src/content/index.test.ts
  modified:
    - vite.config.ts
    - manifest.json

key-decisions:
  - "vite root set to src/ — plugin resolves manifest paths relative to root"
  - "manifest default_icon must be object {48: path}, not string — MV3 schema validation"
  - "document.execCommand assigned via vi.fn() not vi.spyOn — JSDOM does not define the property"
  - "index.test.ts tests pollForChat as inline function rather than importing content/index.ts (avoids chrome.* globals at test time)"

requirements-completed: [DOM-01, DOM-02, DOM-03]

duration: 3min
completed: 2026-03-14
---

# Phase 01 Plan 02: DOM Interaction Layer Summary

**YouTube DOM selector/sender modules + content script entry with frame guard, polling, SPA nav observer, and execCommand/InputEvent fallback text insertion**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-14T00:35:04Z
- **Completed:** 2026-03-14T00:37:69Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- selector.ts: finds anchor in main doc or iframe#chatframe.contentDocument; finds input/send-button via priority candidate lists
- sender.ts: insertText uses document.execCommand primary with InputEvent fallback; submitMessage clicks button or dispatches Enter events
- content/index.ts: frame guard exits in non-target iframes; polls findAnchorWithIframe up to 20 times at 500ms intervals; SPA re-poll on yt-navigate-finish; chrome.runtime message handler for PING/SEND_TEST
- 13 unit tests, 0 todo stubs, all green
- npm run build exits 0; dist/ contains popup, background, content, manifest

## Task Commits

1. **Task 1: selector.ts + tests** - `060ec41` (feat)
2. **Task 2: sender.ts + index.ts + tests + build fixes** - `ae44d68` (feat)

## Files Created/Modified

- `src/content/selector.ts` - findAnchor, findAnchorWithIframe, findInput, findSendButton
- `src/content/sender.ts` - insertText (execCommand/InputEvent), submitMessage (click/Enter)
- `src/content/index.ts` - frame guard, polling, SPA observer, chrome.runtime listener
- `src/content/selector.test.ts` - 7 assertions, JSDOM mock DOM
- `src/content/sender.test.ts` - 4 assertions, vi.fn() on execCommand
- `src/content/index.test.ts` - 2 assertions, vi.useFakeTimers + vi.mock('./selector')
- `vite.config.ts` - added root: src, outDir: dist/
- `manifest.json` - default_icon changed from string to {48: path} object

## Decisions Made

- vite root must be `src/` for vite-plugin-web-extension to resolve popup/index.html
- MV3 manifest `default_icon` requires object format, not string
- `document.execCommand` absent in JSDOM — assign vi.fn() directly instead of vi.spyOn
- index.test.ts tests pollForChat logic inline (not by importing index.ts) to avoid chrome.* globals at test time

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] vite build failed to resolve popup/index.html**
- **Found during:** Task 2 verification (npm run build)
- **Issue:** vite-plugin-web-extension resolves manifest paths from `config.root`; root defaulted to project root but files are under src/
- **Fix:** Set `root: resolve(__dirname, 'src')` and `build.outDir: resolve(__dirname, 'dist')` in vite.config.ts
- **Files modified:** vite.config.ts
- **Commit:** ae44d68

**2. [Rule 1 - Bug] manifest default_icon rejected by plugin schema validator**
- **Found during:** Task 2 verification (npm run build), after fix 1
- **Issue:** MV3 schema requires `default_icon` to be `{size: path}` object, not bare string
- **Fix:** Changed `"default_icon": "icons/icon48.png"` → `"default_icon": { "48": "icons/icon48.png" }`
- **Files modified:** manifest.json
- **Commit:** ae44d68

**3. [Rule 1 - Bug] vi.spyOn(document, 'execCommand') fails in JSDOM**
- **Found during:** Task 2 test run
- **Issue:** JSDOM does not define `execCommand` on document; vi.spyOn throws "property not defined"
- **Fix:** Replaced `vi.spyOn(document, 'execCommand').mockReturnValue(...)` with `document.execCommand = vi.fn().mockReturnValue(...)`
- **Files modified:** src/content/sender.test.ts
- **Commit:** ae44d68

---

**Total deviations:** 3 auto-fixed (2 build config bugs, 1 JSDOM API mismatch)
**Impact on plan:** All fixes required for correct operation; no scope creep.

## Issues Encountered

None beyond the three auto-fixed deviations above.

## User Setup Required

None - no external services needed. Extension loadable in Chrome from dist/.

## Next Phase Readiness

- All 13 unit tests green, 0 todo stubs
- npm run build exits 0, dist/ ready for manual Chrome load
- Phase 2 loop can import from selector.ts/sender.ts/index.ts directly
- Blocker still open: YouTube DOM selectors need runtime validation against live stream

## Self-Check: PASSED

Files verified present: selector.ts, sender.ts, index.ts, all 3 test files, vite.config.ts, manifest.json.
Commits verified: 060ec41, ae44d68 in git log.
