# Pimbalizador

## What This Is

Extensão Chrome que automatiza o envio de comentários em lives do YouTube. O usuário gerencia tudo pelo popup da extensão — configura mensagens, timing e modo de seleção — e o content script executa os envios na live aberta.

## Core Value

Comentários chegam na live de forma automática, com timing variável e seleção configurável, sem o usuário precisar fazer nada após iniciar.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Usuário pode criar e gerenciar múltiplas listas nomeadas de frases
- [ ] Usuário pode iniciar/parar o envio automático pelo popup
- [ ] Usuário pode configurar mensagens por minuto com variância aleatória no timing
- [ ] Usuário pode escolher o modo de seleção: aleatório simples, ponderado ou sequencial
- [ ] Configurações são salvas localmente (chrome.storage.local)
- [ ] Content script detecta o campo de chat do YouTube Live e envia as mensagens
- [ ] Popup avisa quando a taxa de envio está muito agressiva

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

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Somente YouTube Live no v1 | Foco, cada plataforma tem DOM diferente | — Pending |
| Todos os modos de seleção no v1 | Pedido explícito do usuário | — Pending |
| MV3 (Manifest V3) | Requisito atual do Chrome Web Store | — Pending |

---
*Last updated: 2026-03-13 after initialization*
