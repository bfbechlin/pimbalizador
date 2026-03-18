---
phase: 07-ui-redesign
plan: 01
subsystem: ui
tags: [preact, tailwind, signals, components, popup]

requires:
  - phase: 06-visual-refactor
    provides: color tokens (secondary, tertiary, highlight) in index.css

provides:
  - StepperInput component (reusable [−][value][+] stepper)
  - ModeDropdown component (signal-driven dropdown with unicode icons)
  - StatusAvatar component (48px circle + label per runState/chatStatus)
  - ControlView fully rewritten to mockup layout with dark theme

affects: [07-02, 07-03]

tech-stack:
  added: []
  patterns:
    - "Module-level Preact signal for UI open/close state (ModeDropdown open)"
    - "InfoIcon helper inline in view file using signal for hover tooltip"
    - "Grid cols-3 layout for config row (Velocidade / Variação / Modo)"

key-files:
  created:
    - src/popup/components/StepperInput.tsx
    - src/popup/components/ModeDropdown.tsx
    - src/popup/components/StatusAvatar.tsx
  modified:
    - src/popup/views/ControlView.tsx
  deleted:
    - src/popup/views/ConfigView.tsx

key-decisions:
  - "StatusAvatar label copies per UI-SPEC: STATUS PARADO/RODANDO/ERRO"
  - "InfoIcon tooltip uses bg-zinc-800 border-zinc-600 (dark theme, not white popover from ConfigView)"
  - "CHAT_STATUS_LABEL updated to match copywriting contract (Chat conectado vs Chat encontrado)"

patterns-established:
  - "Component files in src/popup/components/ are standalone with no state imports"
  - "View-level signals (openPopover) declared at module scope, not inside component"

requirements-completed: [UI-01]

duration: 10min
completed: 2026-03-18
---

# Phase 7 Plan 01: ControlView Redesign Summary

**StepperInput, ModeDropdown, StatusAvatar components + ControlView rewritten to mockup layout with dark zinc theme and PT-BR copy; ConfigView deleted**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-03-18T21:30:00Z
- **Completed:** 2026-03-18T21:32:30Z
- **Tasks:** 2
- **Files modified:** 5 (3 created, 1 rewritten, 1 deleted)

## Accomplishments

- Three standalone reusable components: StepperInput, ModeDropdown, StatusAvatar
- ControlView rewritten top-to-bottom: avatar → chat status → 3-col config grid → list chips → weighted weights → CTA → running info → shortcut
- ConfigView.tsx deleted with no orphaned imports
- All 65 existing tests continue to pass

## Task Commits

1. **Task 1: Create StepperInput, ModeDropdown, StatusAvatar** - `8118a28` (feat)
2. **Task 2: Rewrite ControlView, delete ConfigView** - `2f7b812` (feat)

## Files Created/Modified

- `src/popup/components/StepperInput.tsx` - [−][value][+] stepper with min/max/disabled
- `src/popup/components/ModeDropdown.tsx` - Signal-driven dropdown; ⊞ Aleatório / ↕ Sequencial / ⚖ Ponderado; outside-click close
- `src/popup/components/StatusAvatar.tsx` - 48px circle + label; bg-secondary/bg-red-500/bg-zinc-500
- `src/popup/views/ControlView.tsx` - Full rewrite; imports all 3 components; PAINEL DE CONTROLE / CONFIGURAÇÕES DO BOT headers; INICIAR/PARAR CTA
- `src/popup/views/ConfigView.tsx` - Deleted; logic merged into ControlView

## Decisions Made

- `CHAT_STATUS_LABEL` updated to match UI-SPEC copywriting contract (`Chat conectado` / `Nenhuma conexão de chat`) vs old `Chat encontrado`
- InfoIcon tooltip uses dark theme (bg-zinc-800) consistent with new dark UI, not white popover from ConfigView
- StatusAvatar labels match copywriting contract exactly: STATUS PARADO / STATUS RODANDO / STATUS ERRO

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. One pre-existing test failure in `src/background/index.test.ts` (unrelated to this plan) was present before and after.

## Next Phase Readiness

- ControlView ready; 07-02 (MensagensView) and 07-03 (AdminView/tabs) can proceed
- All component exports correct for consumption by other views

---
*Phase: 07-ui-redesign*
*Completed: 2026-03-18*

## Self-Check: PASSED

- StepperInput.tsx: exists with `w-7 h-7`, `Math.max(min`, `Math.min(max`
- ModeDropdown.tsx: exists with `const open = signal`, `⊞`, `↕`, `⚖`, `document.addEventListener`
- StatusAvatar.tsx: exists with `bg-secondary`, `bg-red-500`, `bg-zinc-500`, `STATUS RODANDO`, `STATUS ERRO`, `STATUS PARADO`, `w-12 h-12 rounded-full`
- ControlView.tsx: contains `PAINEL DE CONTROLE`, `CONFIGURAÇÕES DO BOT`, all 3 component imports, `INICIAR BOT (ATIVAR)`, `PARAR BOT (DESATIVAR)`, `grid grid-cols-3`, `bg-zinc-`
- ConfigView.tsx: confirmed deleted
- Commits 8118a28 and 2f7b812: confirmed in git log
