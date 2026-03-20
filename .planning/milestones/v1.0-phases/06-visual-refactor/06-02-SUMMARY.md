---
phase: 06-visual-refactor
plan: 02
subsystem: ui
tags: [chrome-extension, offscreencanvas, favicon, background-script]

requires:
  - phase: 04-multi-tab-state-popup-sync
    provides: tab state storage keys and tab lifecycle management

provides:
  - Runtime OffscreenCanvas badge compositing onto single base icon.ico
  - getDotColor helper: running=yellow, ready=green, error=red, non-YouTube=null
  - Non-YouTube tab plain icon reset via chrome.action.setIcon path

affects: [06-03-popup-visual]

tech-stack:
  added: []
  patterns:
    - "OffscreenCanvas badge compositing: fetch base icon → createImageBitmap(resizeWidth) → draw dot → getImageData → setIcon imageData dict"
    - "Cache base ImageBitmap only (not composited result) to avoid stale colors across states"

key-files:
  created: []
  modified:
    - src/background/index.ts
    - manifest.json

key-decisions:
  - "baseBitmapCache caches the raw ImageBitmap (not sized); each renderIconWithBadge call resizes via createImageBitmap options — avoids stale size mismatch"
  - "Non-YouTube tabs use chrome.action.setIcon path (no canvas) — simpler and avoids unnecessary compositing"
  - "Color mapping inverted from original code: running=yellow (not red), ready=green (not yellow)"

patterns-established:
  - "getDotColor(status, running): string | null — pure color derivation, no side effects"

requirements-completed: [VIS-03]

duration: 8min
completed: 2026-03-18
---

# Phase 6 Plan 02: Icon Badge Compositing Summary

**Runtime OffscreenCanvas dot badge compositing onto single icon.ico, replacing 12 pre-made colored icon variants**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-03-18T21:09:06Z
- **Completed:** 2026-03-18T21:17:00Z
- **Tasks:** 1
- **Files modified:** 2 (+ 12 deleted)

## Accomplishments

- Replaced `loadIcon`/`iconCache` with `renderIconWithBadge` compositing colored dot at runtime
- Added `getDotColor(status, running)` with correct color mapping (yellow=running, green=ready, red=error)
- Added non-YouTube tab detection in `onActivated` listener — resets to plain icon via path
- Updated manifest `icons` + `default_icon` to reference `icon.ico` only
- Deleted 12 pre-made icon variants (red/green/yellow/blue .ico, action-*.png, icon-base-*.png)

## Task Commits

1. **Task 1: Rewrite icon compositing + update manifest + delete old icons** — `45352f3` (feat)

## Files Created/Modified

- `src/background/index.ts` — rewritten with renderIconWithBadge, getDotColor, non-YouTube tab handling
- `manifest.json` — icons + default_icon now reference icons/icon.ico

## Decisions Made

- `baseBitmapCache` stores the raw unsized ImageBitmap; each size call resizes via `createImageBitmap(baseBitmapCache, { resizeWidth, resizeHeight })` — avoids stale size mismatch that would occur if cache stored a pre-sized bitmap
- Non-YouTube tabs use `chrome.action.setIcon({ path: ... })` — no canvas compositing needed for plain icon
- Color mapping follows UI-SPEC (not the old inverted code): running → yellow `#facc15`, ready → green `#22c55e`, error → red `#ef4444`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] baseBitmapCache resizing bug**
- **Found during:** Task 1 (writing renderIconWithBadge)
- **Issue:** Initial implementation cached the resized ImageBitmap at first call's size — would cause wrong size at second call (e.g., 48px cache returned for 16px request)
- **Fix:** Cache raw unresized bitmap; resize fresh per call via `createImageBitmap(cache, { resizeWidth, resizeHeight })`
- **Files modified:** src/background/index.ts
- **Verification:** Build passes; logic correct by inspection
- **Committed in:** 45352f3

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug)
**Impact on plan:** Essential correctness fix. No scope creep.

## Issues Encountered

None.

## Next Phase Readiness

- Badge compositing complete; background script handles all states correctly
- 06-03 (popup visual refactor) can proceed independently

---
*Phase: 06-visual-refactor*
*Completed: 2026-03-18*
