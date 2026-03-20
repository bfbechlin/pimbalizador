---
phase: 10
slug: analytics-events-adminview
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-20
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npx vitest run --reporter=verbose 2>&1 | tail -20` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose 2>&1 | tail -20`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 10-01-01 | 01 | 1 | ANLX-06 | unit | `npx vitest run src/background/index.test.ts` | ❌ W0 | pending |
| 10-01-02 | 01 | 1 | ANLX-07 | unit | `npx vitest run src/background/index.test.ts` | ❌ W0 | pending |
| 10-02-01 | 02 | 2 | ANLX-08 | unit | `npx vitest run src/content/loop.test.ts` | ❌ W0 | pending |
| 10-02-02 | 02 | 2 | ANLX-09 | unit | `npx vitest run src/content/loop.test.ts` | ❌ W0 | pending |

*Status: pending · green · red · flaky*

---

## Wave 0 Requirements

- [ ] Tests for `pimb_session_start` event in `src/background/index.test.ts`
- [ ] Tests for `pimb_session_stop` event (popup, shortcut, tab-close paths) in `src/background/index.test.ts`
- [ ] Tests for `pimb_message_sent` event in `src/content/loop.test.ts`
- [ ] Tests for `pimb_error` event in `src/content/loop.test.ts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Events visible in GA4 DebugView | ANLX-06 | Requires real GA4 property + browser | Load extension, start session, open GA4 DebugView, verify pimb_session_start appears with correct params |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
