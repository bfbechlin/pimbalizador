# Pimbalizador

## What This Is

Extensão Chrome que automatiza o envio de comentários em lives do YouTube. O usuário gerencia tudo pelo popup da extensão — configura mensagens, timing e modo de seleção — e o content script executa os envios na live aberta.

## Core Value

Comentários chegam na live de forma automática, com timing variável e seleção configurável, sem o usuário precisar fazer nada após iniciar.

## Requirements

### Validated

- ✓ Usuário pode criar e gerenciar múltiplas listas nomeadas de frases — v1.0/Phase 3
- ✓ Usuário pode iniciar/parar o envio automático pelo popup — v1.0/Phase 2
- ✓ Usuário pode configurar mensagens por minuto com variância aleatória no timing — v1.0/Phase 3
- ✓ Usuário pode escolher o modo de seleção: aleatório simples, ponderado ou sequencial — v1.0/Phase 2
- ✓ Configurações são salvas localmente (chrome.storage.local) — v1.0/Phase 2
- ✓ Content script detecta o campo de chat do YouTube Live e envia as mensagens — v1.0/Phase 1
- ✓ Popup avisa quando a taxa de envio está muito agressiva — v1.0/Phase 3

### Active

<!-- Current Milestone: v1.1 GA -->

- [ ] Extensão envia eventos de analytics (start, stop, erros, configuração, mensagens enviadas) via GA4 Measurement Protocol
- [ ] Eventos incluem conteúdo das mensagens enviadas e duração da sessão
- [ ] measurement_id e api_secret são configuráveis pelo usuário (AdminView)

### Out of Scope

- Twitch, TikTok, Instagram — somente YouTube Live por ora
- Resposta a comentários — modo futuro, não implementado agora
- Comentários em posts/vídeos — somente live chat
- Backend/servidor — tudo local

## Context

- Extensão Chrome Manifest V3
- Comunicação popup ↔ content script via chrome.runtime.sendMessage / chrome.tabs.sendMessage
- Armazenamento: chrome.storage.local para persistência das listas e configs
- YouTube Live usa um iframe ou elemento específico para o chat — content script precisa encontrar o input de mensagem e simular digitação + envio
- Modos de seleção: aleatório (uniforme), ponderado (peso por mensagem), sequencial (ordem da lista em loop)
- Timing: usuário define msgs/min + variância; extensão calcula intervalo base ± variância aleatória

## Constraints

- **Plataforma**: Chrome Extension MV3 — sem acesso a APIs externas sem permissão explícita
- **Armazenamento**: chrome.storage.local apenas — sem servidor
- **Target**: YouTube Live chat únicamente

## Current Milestone: v1.1 GA

**Goal:** Adicionar integração com GA4 Measurement Protocol para tracking granular de uso da extensão.

**Target features:**
- Analytics: events de start/stop, erros, config usada, mensagens enviadas, duração de sessão
- Setup: measurement_id + api_secret configuráveis via AdminView (chrome.storage.local)
- Client ID persistido para identificar sessões únicas

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Somente YouTube Live no v1 | Foco, cada plataforma tem DOM diferente | ✓ Good |
| Todos os modos de seleção no v1 | Pedido explícito do usuário | ✓ Good |
| MV3 (Manifest V3) | Requisito atual do Chrome Web Store | ✓ Good |
| Estado por tab ID no storage | Multi-tab sem conflito; popup lê storage direto | — Pending |
| Listas globais, config por tab | Listas são ativos do usuário; config/estado é contexto da tab | — Pending |

---
*Last updated: 2026-03-20 after v1.1 GA milestone start*
