---
phase: 4
slug: multi-tab-state-popup-sync
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-17
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.0 |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/shared/storage.test.ts src/content/index.test.ts src/popup/state.test.ts` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run src/shared/storage.test.ts src/content/index.test.ts src/popup/state.test.ts`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** ~5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 4-01-01 | 01 | 0 | TAB-04 | unit | `npx vitest run src/background/index.test.ts` | ❌ Wave 0 | ⬜ pending |
| 4-01-02 | 01 | 1 | TAB-01, TAB-02, TAB-05 | unit | `npx vitest run src/shared/storage.test.ts` | ✅ needs cases | ⬜ pending |
| 4-01-03 | 01 | 1 | TAB-01, TAB-04 | unit | `npx vitest run src/content/index.test.ts` | ✅ needs cases | ⬜ pending |
| 4-01-04 | 01 | 1 | TAB-03, TAB-04 | unit | `npx vitest run src/background/index.test.ts` | ❌ Wave 0 | ⬜ pending |
| 4-02-01 | 02 | 2 | SYNC-01, SYNC-02, SYNC-03 | unit | `npx vitest run src/popup/state.test.ts` | ✅ needs cases | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/background/index.test.ts` — stubs + cases for TAB-04 (onRemoved cleanup) and GET_TAB_ID handler

*All other test files already exist; only new test cases needed, no new files.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Two tabs run loops simultaneously | TAB-03 | Requires two live browser tabs | Open two YouTube Live tabs, start sending on each with different configs, verify both send independently |
| Popup shows correct state per tab | SYNC-01 | Requires real browser popup | Start loop in Tab A, switch to Tab B, open popup — verify "stopped"; switch to Tab A, open popup — verify "running" |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
