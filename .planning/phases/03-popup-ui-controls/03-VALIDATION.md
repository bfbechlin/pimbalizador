---
phase: 3
slug: popup-ui-controls
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-16
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest ^4.1.0 + jsdom |
| **Config file** | vitest.config.ts (root) |
| **Quick run command** | `npx vitest run src/popup` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run src/popup`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 3-01-01 | 01 | 0 | LIST-01..09, CONF-01..05, CTRL-06 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-02 | 01 | 1 | LIST-01 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-03 | 01 | 1 | LIST-02 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-04 | 01 | 1 | LIST-03 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-05 | 01 | 1 | LIST-04 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-06 | 01 | 1 | LIST-05 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-07 | 01 | 1 | LIST-06 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-08 | 01 | 1 | LIST-07 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-09 | 01 | 1 | LIST-08 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-01-10 | 01 | 1 | LIST-09 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-02-01 | 02 | 1 | CONF-01..05 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-02-02 | 02 | 1 | CTRL-06 | unit | `npx vitest run src/popup/state.test.ts` | ❌ W0 | ⬜ pending |
| 3-02-03 | 02 | 1 | CTRL-03 | manual | Open popup on YouTube Live; check status badge | manual | ⬜ pending |
| 3-02-04 | 02 | 1 | CTRL-04 | manual | Open popup; check chat connection status indicator | manual | ⬜ pending |
| 3-02-05 | 02 | 1 | CTRL-05 | manual | Open popup; check next message preview display | manual | ⬜ pending |
| 3-02-06 | 02 | 1 | CTRL-07 | manual | Press Ctrl+Shift+Y; verify start/stop toggles | manual | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/popup/state.test.ts` — stubs for LIST-01..09, CONF-01..05, CTRL-06
- [ ] `crypto.randomUUID` mock: `vi.stubGlobal('crypto', { randomUUID: () => 'test-id' })`
- [ ] vitest.config.ts `include` already covers `src/**/*.test.ts` — no config change needed

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Running/stopped status badge | CTRL-03 | Requires live YouTube tab + content script | Open popup on YouTube Live, start/stop loop, verify badge color |
| Chat connection status indicator | CTRL-04 | Requires live content script STATUS messages | Open popup on YouTube Live, verify connection status shown |
| Next message preview | CTRL-05 | Requires active list + live state | Open popup with active list, verify preview text shown |
| Keyboard shortcut toggle | CTRL-07 | Requires keyboard event + live tab | Navigate to YouTube Live, press Ctrl+Shift+Y, verify toggle |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
