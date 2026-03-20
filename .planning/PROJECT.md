# Pimbalizador

## What This Is

Extensão Chrome que automatiza o envio de comentários em lives do YouTube. O usuário gerencia tudo pelo popup — configura listas de mensagens, timing, modo de seleção — e o content script executa os envios. Inclui analytics GA4 para tracking de uso.

## Core Value

Comentários chegam na live de forma automática, com timing variável e seleção configurável, sem o usuário precisar fazer nada após iniciar.

## Current State (v1.0 — shipped 2026-03-20)

- **~3.800 LOC** TypeScript/TSX | 111 testes | Chrome MV3
- **Stack:** Vite + Preact + Tailwind v4 + Vitest
- **Features:** Loop de envio multi-tab, 3 modos de seleção, atalho de teclado, dark theme popup, favicon dinâmico, GA4 analytics (4 eventos)
- **Known tech debt:** measurement_id/api_secret hardcoded em `ga-config.ts` (não configurável pelo usuário)

## Requirements

### Validated

- ✓ Usuário pode criar e gerenciar múltiplas listas nomeadas de frases — v1.0/Phase 3
- ✓ Usuário pode iniciar/parar o envio automático pelo popup — v1.0/Phase 2
- ✓ Usuário pode configurar mensagens por minuto com variância aleatória no timing — v1.0/Phase 3
- ✓ Usuário pode escolher o modo de seleção: aleatório simples, ponderado ou sequencial — v1.0/Phase 2
- ✓ Configurações são salvas localmente (chrome.storage.local) — v1.0/Phase 2
- ✓ Content script detecta o campo de chat do YouTube Live e envia as mensagens — v1.0/Phase 1
- ✓ Popup avisa quando a taxa de envio está muito agressiva — v1.0/Phase 3
- ✓ Atalho de teclado toggle sem abrir o popup — v1.0/Phase 5
- ✓ Estado independente por tab, popup sempre sincronizado — v1.0/Phase 4
- ✓ GA4 analytics: 4 eventos (session_start, session_stop, message_sent, error) — v1.0/Phase 9-10

### Active

- [ ] measurement_id e api_secret configuráveis pelo usuário via AdminView (tech debt v1.0)

### Out of Scope

- Twitch, TikTok, Instagram — somente YouTube Live
- Resposta a comentários — modo futuro
- Comentários em posts/vídeos — somente live chat
- Backend/servidor — tudo local

## Constraints

- **Plataforma**: Chrome Extension MV3
- **Armazenamento**: chrome.storage.local apenas — sem servidor
- **Target**: YouTube Live chat únicamente

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Somente YouTube Live no v1 | Foco, cada plataforma tem DOM diferente | ✓ Good |
| Todos os modos de seleção no v1 | Pedido explícito do usuário | ✓ Good |
| MV3 (Manifest V3) | Requisito atual do Chrome Web Store | ✓ Good |
| Estado por tab ID no storage | Multi-tab sem conflito; popup lê storage direto | ✓ Good |
| Listas globais, config por tab | Listas são ativos do usuário; config/estado é contexto da tab | ✓ Good |
| GA4 via Measurement Protocol no background | MV3 restringe fetch no content script; background tem permissão | ✓ Good |
| GA credentials hardcoded em ga-config.ts | Simples para MVP; configurável via UI é next milestone | ⚠ Revisit |

---
*Last updated: 2026-03-20 after v1.0 milestone*
