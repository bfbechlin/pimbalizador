---
phase: 1
slug: scaffold-dom
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-14
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ~1.x |
| **Config file** | `vitest.config.ts` — Wave 0 installs |
| **Quick run command** | `npx vitest run` |
| **Full suite command** | `npx vitest run --reporter=verbose` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run`
- **After every plan wave:** Run `npx vitest run --reporter=verbose`
- **Before `/gsd:verify-work`:** Full suite green + manual checklist below
- **Max feedback latency:** ~5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| scaffold | 01-01 | 1 | SCAF-01 | manual | — | ❌ W0 | ⬜ pending |
| inject | 01-01 | 1 | SCAF-02 | manual | — | ❌ W0 | ⬜ pending |
| popup-render | 01-01 | 1 | SCAF-03 | manual | — | ❌ W0 | ⬜ pending |
| selector-anchor | 01-02 | 2 | DOM-01 | unit | `npx vitest run src/content/selector.test.ts` | ❌ W0 | ⬜ pending |
| selector-input | 01-02 | 2 | DOM-01 | unit | `npx vitest run src/content/selector.test.ts` | ❌ W0 | ⬜ pending |
| sender-insert | 01-02 | 2 | DOM-02 | unit | `npx vitest run src/content/sender.test.ts` | ❌ W0 | ⬜ pending |
| sender-submit | 01-02 | 2 | DOM-02 | unit | `npx vitest run src/content/sender.test.ts` | ❌ W0 | ⬜ pending |
| polling-exhaust | 01-02 | 2 | DOM-03 | unit | `npx vitest run src/content/index.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/content/selector.test.ts` — stubs for DOM-01 (anchor detection, input try-and-error)
- [ ] `src/content/sender.test.ts` — stubs for DOM-02 (event dispatch on mock element)
- [ ] `src/content/index.test.ts` — stubs for DOM-03 (polling retry exhaustion → onChatNotFound)
- [ ] `vitest.config.ts` — Vitest setup with jsdom environment

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Extension loads without errors | SCAF-01 | Requires Chrome extension runtime | `chrome://extensions` → load unpacked → verify no errors |
| Content script injects into YouTube | SCAF-02 | Requires real browser + YouTube tab | DevTools → Sources → verify content script listed |
| Popup renders on icon click | SCAF-03 | Requires browser UI | Click toolbar icon → verify popup appears |
| Test button sends message to chat | DOM-02 | Requires live YouTube stream | Open live → click test button → verify message in chat input |
| Badge updates on chat not found | DOM-03 | Requires browser + extension | Navigate away from live → verify badge/popup status changes |

**Manual verification checklist (before `/gsd:verify-work`):**

- [ ] Extension installs without errors in `chrome://extensions`
- [ ] Popup renders when clicking toolbar icon
- [ ] DevTools shows content script injected in YouTube tab
- [ ] Content script log visible in DevTools Console
- [ ] Popup test button triggers content script (visible in DevTools)
- [ ] Hardcoded test message appears in YouTube Live chat input
- [ ] Message submits successfully
- [ ] Navigating away from live shows "Chat não encontrado" in popup
- [ ] Badge updates to reflect connection status

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
