# Phase 5: Keyboard Shortcut - Context

**Gathered:** 2026-03-18
**Status:** Ready for planning

<domain>
## Phase Boundary

User can toggle sending on the active YouTube Live tab without opening the popup, via a keyboard shortcut handled in the background script.

</domain>

<decisions>
## Implementation Decisions

### Core implementation (already done)
- Manifest already declares `toggle-sending` command with `Ctrl+Shift+Y` / `Cmd+Shift+Y`
- Background `chrome.commands.onCommand` handler already implemented and tested
- Handler reads `tab_state_<tabId>` from storage, sends STOP (if running) or START (if stopped) to content script
- Tests cover STOP, START, and unknown command cases
- Both SHORT-01 and SHORT-02 are satisfied — phase work is limited to user discovery

### Shortcut discovery
- Show shortcut hint beside/below the Start/Stop button in ControlView
- Use `chrome.commands.getAll()` to read the actual configured key combo at runtime
- Format platform-appropriately (e.g., "⌘⇧Y" on Mac, "Ctrl+Shift+Y" elsewhere)
- If no shortcut is configured by the user, hide the hint entirely (no empty state shown)

### Claude's Discretion
- Exact visual placement and styling of the hint (below button, muted text, etc.)
- How to handle `chrome.commands.getAll()` async call in the popup (load on mount, store in signal)

</decisions>

<canonical_refs>
## Canonical References

No external specs — requirements fully captured in decisions above.

- `src/background/index.ts` — existing `chrome.commands.onCommand` handler (already complete)
- `src/popup/views/ControlView.tsx` — Start/Stop button where hint should be added
- `manifest.json` — `commands` declaration with default shortcut keys

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `chrome.commands.getAll()` — MV3 API to read current key bindings; returns array of Command objects with `shortcut` string (empty string if unbound)
- `ControlView.tsx`: Start/Stop button at bottom of component — hint goes here

### Established Patterns
- Signals for UI state (`signal()` from `@preact/signals`) — use a signal to store the resolved shortcut string, loaded via `useEffect` on mount
- Muted helper text in existing UI uses `text-xs text-gray-400` / `text-gray-500` classes

### Integration Points
- Only ControlView needs to change — background and manifest are already complete

</code_context>

<specifics>
## Specific Ideas

- No specific reference requested — standard keyboard shortcut hint pattern is sufficient

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-keyboard-shortcut*
*Context gathered: 2026-03-18*
