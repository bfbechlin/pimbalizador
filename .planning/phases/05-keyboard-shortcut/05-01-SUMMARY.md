---
phase: 05-keyboard-shortcut
plan: 01
subsystem: ui
tags: [preact, chrome-commands, keyboard-shortcut]

requires:
  - phase: 05-keyboard-shortcut
    provides: background handler + manifest commands declaration (SHORT-01, SHORT-02)

provides:
  - Shortcut hint UI below Start/Stop button in ControlView

affects: []

tech-stack:
  added: []
  patterns:
    - "chrome.commands.getAll in useEffect on mount for shortcut discovery"
    - "Symbol substitution: Command→⌘, Shift→⇧"

key-files:
  created: []
  modified:
    - src/popup/views/ControlView.tsx
    - manifest.json

key-decisions:
  - "Shortcut formatting inlined in useEffect (no helper fn needed)"
  - "try/catch around chrome.commands.getAll returns no-op on failure"
  - "Shortcut changed from Ctrl+Shift+Y to Alt+Shift+S (Mac: Command+Shift+S) to avoid Bitwarden conflict"

patterns-established:
  - "Shortcut label null when unbound — conditional render hides hint"

requirements-completed:
  - SHORT-01
  - SHORT-02

duration: 1min
completed: 2026-03-18
---

# Phase 5 Plan 01: Keyboard Shortcut Hint Summary

**Shortcut hint (⌘⇧S / Alt+⇧S) rendered below toggle button via chrome.commands.getAll, hidden when unbound; default shortcut changed to Alt+Shift+S to resolve Bitwarden conflict**

## Performance

- **Duration:** ~20 min
- **Started:** 2026-03-18T14:12:34Z
- **Completed:** 2026-03-18T14:30:00Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Added `shortcutLabel` state initialized null
- useEffect on mount queries `chrome.commands.getAll` for `toggle-sending`
- Formats shortcut: `Command`→`⌘`, `Shift`→`⇧`, strips `+` separators
- Renders `<kbd>` hint below button only when shortcut is configured

## Task Commits

1. **Task 1: Add shortcut hint to ControlView** - `f9d64ea` (feat)
2. **Task 2 deviation: Fix shortcut conflict** - `4974569` (fix)

## Files Created/Modified
- `src/popup/views/ControlView.tsx` - shortcutLabel state, getAll useEffect, conditional kbd hint
- `manifest.json` - shortcut changed from Ctrl+Shift+Y to Alt+Shift+S

## Decisions Made
- Formatting logic inlined in useEffect — no standalone helper needed given single call site
- Shortcut changed to Alt+Shift+S; Bitwarden claims Ctrl+Shift+Y so Chrome cleared the shortcut

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Changed conflicting default shortcut**
- **Found during:** Task 2 verification (human-verify checkpoint)
- **Issue:** Ctrl+Shift+Y collided with Bitwarden; Chrome cleared the shortcut, hint never appeared
- **Fix:** Changed manifest.json suggested_key to Alt+Shift+S (default) and Command+Shift+S (mac)
- **Files modified:** manifest.json
- **Verification:** Build passes; shortcut no longer conflicts
- **Committed in:** 4974569

---

**Total deviations:** 1 auto-fixed (bug — conflicting shortcut)
**Impact:** Fix required for feature to work. No scope creep.

## Issues Encountered
- Bitwarden extension claimed Ctrl+Shift+Y, causing Chrome to clear the Pimbalizador shortcut. Resolved by switching to Alt+Shift+S.

## User Setup Required
None.

## Next Phase Readiness
- Phase 05 complete; keyboard shortcut feature fully shipped
- Reload unpacked extension from dist/ for the new shortcut to take effect

---
*Phase: 05-keyboard-shortcut*
*Completed: 2026-03-18*
