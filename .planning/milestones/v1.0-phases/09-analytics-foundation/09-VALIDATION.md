---
phase: 9
slug: analytics-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-20
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/shared/analytics.test.ts` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run src/shared/analytics.test.ts`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** ~5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 09-01-01 | 01 | 0 | ANLX-01 | stub | `npx vitest run src/shared/analytics.test.ts` | ❌ W0 | ⬜ pending |
| 09-01-02 | 01 | 1 | ANLX-01 | unit | `npx vitest run src/shared/analytics.test.ts` | ✅ | ⬜ pending |
| 09-01-03 | 01 | 1 | ANLX-05 | manual | Load extension in Chrome, verify no manifest errors | N/A | ⬜ pending |
| 09-01-04 | 01 | 1 | ANLX-02 | unit | `npx vitest run src/shared/analytics.test.ts` | ✅ | ⬜ pending |
| 09-01-05 | 01 | 1 | ANLX-03 | unit | `npx vitest run` | ✅ | ⬜ pending |
| 09-01-06 | 01 | 1 | ANLX-04 | unit | `npx vitest run` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/shared/analytics.test.ts` — stubs for ANLX-01 (module exists and exports sendEvent), ANLX-02 (client_id generated once), ANLX-03 (session_id per tab)
- [ ] `src/shared/ga-config.ts` — placeholder with empty strings (real values filled in Wave 1)

*Wave 0 creates test file stubs so Vitest exits 0 before implementation.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Extension loads without manifest errors | ANLX-05 | Requires Chrome runtime | Load unpacked extension in chrome://extensions, verify no errors badge |
| content script cannot reach google-analytics.com directly | ANLX-04 | Requires live YouTube tab + DevTools | Open YouTube Live tab, inspect Network tab, verify no requests from content script to google-analytics.com |
| `client_id` survives extension restart | ANLX-02 | Requires Chrome runtime | Note client_id in storage, reload extension, confirm same value |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
