---
phase: 01-scaffold-dom
plan: "01"
subsystem: infra
tags: [vite, preact, tailwind, chrome-extension, mv3, typescript]

requires:
  - phase: 01-scaffold-dom/01-00
    provides: package.json with vitest, src/content test stubs
provides:
  - MV3 manifest with storage/tabs/scripting + youtube host_permissions + all_frames
  - Vite build pipeline with vite-plugin-web-extension + preact
  - Discriminated union message types (ToContent, ToPopup) in src/shared/messages.ts
  - Popup skeleton (status display + sendTest button)
  - Background service worker (badge update, no timers)
affects: [01-scaffold-dom/01-02]

tech-stack:
  added: [vite, @preact/preset-vite, vite-plugin-web-extension, @types/chrome, tailwindcss@4, preact, @preact/signals]
  patterns: [ESM vite config with import.meta.url __dirname shim, tailwind v4 CSS import instead of config file]

key-files:
  created:
    - manifest.json
    - vite.config.ts
    - tsconfig.json
    - public/icons/icon48.png
    - src/shared/messages.ts
    - src/popup/index.html
    - src/popup/main.tsx
    - src/popup/App.tsx
    - src/background/index.ts
    - src/styles/index.css
  modified:
    - package.json

key-decisions:
  - "Tailwind v4 installed — no tailwind.config.js or postcss.config.js needed; CSS uses @import tailwindcss"
  - "vite.config.ts uses import.meta.url + fileURLToPath for __dirname shim (ESM package)"
  - "src/content/index.ts intentionally absent — plan 02 creates it"

patterns-established:
  - "Popup imports chrome.* globals directly (typed via @types/chrome, no mock needed at build time)"
  - "No timers in background service worker — badge updates only via message listener"

requirements-completed: [SCAF-01, SCAF-02, SCAF-03]

duration: 3min
completed: 2026-03-14
---

# Phase 01 Plan 01: Scaffold DOM Summary

**MV3 extension scaffold: Vite+Preact+Tailwind build pipeline, manifest with youtube permissions, shared message types, popup skeleton, and badge-update background worker**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-14T03:29:40Z
- **Completed:** 2026-03-14T03:32:48Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- Created MV3 manifest (permissions: storage/tabs/scripting, host: youtube.com, all_frames: true)
- Wired Vite build with vite-plugin-web-extension v4.5 + @preact/preset-vite
- Defined exact message contract (ToContent, ToPopup) that plan 02 implements against
- Popup shows status via @preact/signals + sends test message to content script
- Background worker updates badge text/color on STATUS, zero timers

## Task Commits

1. **Task 1: Init build pipeline** - `e776ad7` (chore)
2. **Task 2: Scaffold source files** - `c420e18` (feat)

## Files Created/Modified
- `package.json` - type=module, build/dev/test scripts, all deps
- `manifest.json` - MV3, permissions, youtube host_permissions, all_frames
- `vite.config.ts` - vite-plugin-web-extension + preact, ESM __dirname shim
- `tsconfig.json` - ESNext/bundler, preact jsx transform
- `public/icons/icon48.png` - 48x48 placeholder icon
- `src/shared/messages.ts` - ToContent + ToPopup discriminated unions
- `src/popup/index.html` - no inline scripts (MV3 CSP compliant)
- `src/popup/main.tsx` - render entry + tailwind import
- `src/popup/App.tsx` - status signal display + sendTest button
- `src/background/index.ts` - badge update listener, no timers
- `src/styles/index.css` - @import "tailwindcss" (v4 syntax)

## Decisions Made
- Tailwind v4 has no CLI init and no config file — CSS uses `@import "tailwindcss"` directly
- vite.config.ts requires ESM `__dirname` shim via `fileURLToPath(import.meta.url)`
- content/index.ts absent by design; plan 02 creates it before `npm run build`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Tailwind v4 init command unavailable**
- **Found during:** Task 1
- **Issue:** `npx tailwindcss init -p` fails — v4 has no CLI binary, no tailwind.config.js
- **Fix:** Skipped tailwind.config.js + postcss.config.js; used v4 CSS `@import "tailwindcss"` in src/styles/index.css
- **Files modified:** src/styles/index.css (created)
- **Verification:** vitest run exits 0; tailwind classes usable in App.tsx
- **Committed in:** c420e18 (Task 2 commit)

**2. [Rule 1 - Bug] vite.config.ts `require()` unavailable in ESM**
- **Found during:** Task 1
- **Issue:** Plan used `require('./manifest.json')` but package.json is `type: module`
- **Fix:** Used `readFileSync` + `JSON.parse` with ESM `fileURLToPath`/`dirname` shim
- **Files modified:** vite.config.ts
- **Verification:** vite.config.ts valid TypeScript, no CommonJS calls
- **Committed in:** e776ad7 (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs — both Tailwind v4 API changes vs plan assumptions)
**Impact on plan:** Both fixes required for correct operation; no scope creep.

## Issues Encountered
None beyond the two Tailwind v4 and ESM deviations above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- `npx vitest run` exits 0 (12 todo stubs)
- Plan 02 can create `src/content/index.ts` and then `npm run build` exits 0
- manifest.json contracts are in place; no blockers

---
*Phase: 01-scaffold-dom*
*Completed: 2026-03-14*

## Self-Check: PASSED

All files verified present. Both commits (e776ad7, c420e18) confirmed in git log.
