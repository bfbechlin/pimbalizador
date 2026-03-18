---
phase: 7
slug: ui-redesign
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-18
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts (if exists) or package.json |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 07-xx-01 | TBD | 1 | UI-SPEC color | unit | `npm test` | ✅ | ⬜ pending |
| 07-xx-02 | TBD | 1 | Badge color | unit | `npm test` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Update `src/background/index.test.ts` — update color assertions to remove `#facc15`, add `#5cbcae` and `#ef4444`

*Existing test infrastructure covers all phase requirements — only badge color assertions need updating.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Visual layout matches mockup | UI-SPEC layout | Visual comparison | Open popup, compare each tab against CONTEXT.md spec |
| Dropdown closes on outside click | UI-SPEC interaction | DOM event testing complex | Click outside ModeDropdown, verify it closes |
| Stepper +/− increments correctly | UI-SPEC interaction | Preact signal reactivity | Click +/− on speed/variance, verify value changes |
| "NÃO SALVO" badge shows on dirty state | UI-SPEC copywriting | State-dependent visual | Make edit in Mensagens tab, verify badge appears |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
