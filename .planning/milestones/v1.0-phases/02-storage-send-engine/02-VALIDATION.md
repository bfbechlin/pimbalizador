---
phase: 2
slug: storage-send-engine
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-16
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest ^4.1.0 |
| **Config file** | `vitest.config.ts` (root) |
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
| 02-01-01 | 01 | 0 | STOR-01, STOR-02, STOR-03 | unit stub | `npm test -- src/shared/storage.test.ts` | ❌ W0 | ⬜ pending |
| 02-01-02 | 01 | 0 | LOOP-01..05, CTRL-01, CTRL-02 | unit stub | `npm test -- src/content/loop.test.ts` | ❌ W0 | ⬜ pending |
| 02-01-03 | 01 | 1 | STOR-01, STOR-02, STOR-03 | unit | `npm test -- src/shared/storage.test.ts` | ❌ W0 | ⬜ pending |
| 02-02-01 | 02 | 1 | LOOP-01, LOOP-02 | unit | `npm test -- src/content/loop.test.ts` | ❌ W0 | ⬜ pending |
| 02-02-02 | 02 | 1 | LOOP-03, LOOP-04, LOOP-05 | unit | `npm test -- src/content/loop.test.ts` | ❌ W0 | ⬜ pending |
| 02-02-03 | 02 | 1 | CTRL-01, CTRL-02 | unit | `npm test -- src/content/loop.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/shared/storage.test.ts` — stubs for STOR-01, STOR-02, STOR-03; `vi.stubGlobal('chrome', { storage: { local: { get: vi.fn(), set: vi.fn(), onChanged: { addListener: vi.fn() } } } })`
- [ ] `src/content/loop.test.ts` — stubs for LOOP-01 through LOOP-05, CTRL-01, CTRL-02; uses `vi.useFakeTimers()`
- [ ] `src/shared/types.ts` — StorageSchema, MessageList, MessageItem, SendConfig interfaces (prerequisite for test imports)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Storage persists across popup close/open | STOR-01, STOR-02 | Requires real Chrome extension runtime | Load extension, add list, close popup, reopen, verify data present |
| Loop START/STOP via popup button | CTRL-01, CTRL-02 | Requires real tab + content script | Load YouTube Live, click START, verify messages sending; click STOP, verify loop halts |
| Slow mode pause/resume | LOOP-01 | YouTube anti-spam is live environment only | Trigger slow mode, verify popup shows "aguardando slow mode", verify resume |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
