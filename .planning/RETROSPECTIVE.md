# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.0 — MVP

**Shipped:** 2026-03-20
**Phases:** 10 | **Plans:** 21 | **Timeline:** 7 dias

### What Was Built

1. Chrome MV3 extension scaffold — Vite + Preact + Tailwind v4 + TypeScript + Vitest do zero
2. Send loop com timing configurável, variância aleatória, modos random/sequential/weighted
3. Popup completo — gerenciamento de listas, controles, status do chat, import/export JSON
4. Multi-tab state independente com popup sempre sincronizado ao estado real
5. Atalho de teclado (toggle sem abrir popup)
6. Visual refactor — nova paleta + favicon dinâmico via OffscreenCanvas
7. Dark theme redesign — StatusAvatar, StepperInput, ModeDropdown, tab nav
8. GA4 analytics — módulo puro + 4 eventos (session_start, session_stop, message_sent, error)

### What Worked

- Planejamento fase a fase com PLAN.md detalhado antes de executar — evitou retrabalho
- TDD rigoroso desde fase 1 — 111 testes no final sem regressões
- Wave-based parallel execution — fases com planos independentes rodaram em paralelo
- Separar analytics em 2 fases (foundation + events) tornou o código mais limpo

### What Was Inefficient

- `ga-config.ts` com credentials hardcoded ficou como tech debt — devia ter sido configurável desde o início
- AdminView foi planejada para fase 10 mas não foi implementada (requisitos não cobriam)
- Alguns testes do content script quebraram com mudanças no mock de `sendMessage` (acoplamento)

### Patterns Established

- Todo evento GA4 passa pelo background (nunca pelo content script) — padrão MV3
- `debug_mode: 1` no payload (não endpoint separada) para ver no DebugView
- Storage keys com prefixo de tab ID para estado multi-tab isolado

### Key Lessons

- Measurement Protocol para DebugView precisa de `debug_mode: 1` no **payload**, não do endpoint `/debug/mp/collect`
- OffscreenCanvas é o único jeito de compositar imagens no service worker MV3
- Preact signals funcionam bem para estado do popup mas precisam de inicialização explícita do storage

### Cost Observations

- Sessions: ~15 sessões de desenvolvimento
- Notable: fases de UI (6, 7) foram as mais iterativas — mockup ajudou muito

---

## Cross-Milestone Trends

| Milestone | Phases | Plans | Days | Tests at end |
|-----------|--------|-------|------|-------------|
| v1.0 MVP  | 10     | 21    | 7    | 111         |
