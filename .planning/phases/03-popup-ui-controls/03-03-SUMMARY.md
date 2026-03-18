---
phase: 03-popup-ui-controls
plan: 03
subsystem: ui
tags: [preact, tailwind, chrome-commands, background-script, uat]

requires:
  - phase: 03-popup-ui-controls
    provides: state.ts signals, ListsView, MessageRow, ListSelector

provides:
  - "ConfigView: msgsPerMin, variancePct, mode selector, active list, per-message weights (weighted mode only)"
  - "ControlView: run status badge, chat status, next preview, rate warning, start/stop button"
  - "App.tsx: 3-tab nav (Controle/Listas/Admin), loadFromStorage on mount, save status indicator"
  - "manifest.json: toggle-sending Ctrl+Shift+Y command"
  - "background/index.ts: chrome.commands.onCommand toggle listener"
  - "Dynamic toolbar icons: green (running), red (error), yellow (retrying), blue (default)"
  - "Admin tab with password gate, debug toggle, and reset"

affects:
  - End-to-end popup functionality complete

tech-stack:
  added: []
  patterns:
    - "chrome.commands API for keyboard shortcut toggle"
    - "Dynamic icon via fetch+ImageData in service worker"
    - "Debounced save with isDirty/isSaving signals"

key-files:
  created:
    - src/popup/views/ConfigView.tsx
    - src/popup/views/ControlView.tsx
    - src/popup/views/AdminView.tsx
  modified:
    - src/popup/App.tsx
    - src/popup/index.html
    - manifest.json
    - src/background/index.ts

key-decisions:
  - "activeListIds changed to array to support multi-list weighted sending"
  - "Config merged into Controle tab via accordion/popover to reduce tab switching"
  - "Admin tab password-gated for debug/reset functionality"
  - "Dynamic toolbar icons via fetch+ImageData (.ico files) — setIcon requires ImageData in MV3 SW"
  - "Debounced storage writes with isDirty indicator to avoid write-storm on rapid input"

requirements-completed:
  - CONF-01
  - CONF-02
  - CONF-03
  - CONF-04
  - CONF-05
  - CTRL-03
  - CTRL-04
  - CTRL-05
  - CTRL-06
  - CTRL-07

completed: 2026-03-17
---

# Phase 3 Plan 03: Config + Controls UI Summary

**Complete popup UI — ConfigView, ControlView, 3-tab App, keyboard shortcut, dynamic toolbar icons**

## Accomplishments
- ConfigView with msgsPerMin, variancePct, mode selector, per-message weights (weighted mode only)
- ControlView with run/stopped badge, chat status, next message preview, rate warning, start/stop
- 3-tab navigation (Controle/Listas/Admin) with save status indicator
- Keyboard shortcut Ctrl+Shift+Y (Cmd+Shift+Y on mac) wired through chrome.commands + background
- Dynamic toolbar icons: blue (default), green (running), red (error), yellow (retrying)
- Admin tab with password gate, debug flag toggle, and full reset
- Multiple side-work improvements: single-row config layout, accordion lists, list chips, debounced save, PT-BR labels

## Files Created/Modified
- `src/popup/views/ConfigView.tsx` — configuration UI
- `src/popup/views/ControlView.tsx` — run controls and status
- `src/popup/views/AdminView.tsx` — admin/debug panel
- `src/popup/App.tsx` — 3-tab routing + save status
- `manifest.json` — commands block
- `src/background/index.ts` — toggle-sending command listener + dynamic icons

## UAT
Manually verified on YouTube Live: lists, config, start/stop, keyboard shortcut, icon states.

## Deviations from Plan
- Added Admin tab (not in original plan) for debug/reset
- activeListId → activeListIds (array) to support multi-list weighted mode
- Config merged into Controle tab via popover — reduces tab switching
- Dynamic toolbar icons added beyond original spec
