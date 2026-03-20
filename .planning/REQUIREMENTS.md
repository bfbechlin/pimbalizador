# Requirements: Pimbalizador

**Defined:** 2026-03-13
**Core Value:** Comentários chegam na live de forma automática, com timing variável e seleção configurável, sem o usuário precisar fazer nada após iniciar.

## v1 Requirements (v1.0 — Concluído)

### Scaffold

- [x] **SCAF-01**: Extensão carrega no Chrome como MV3 com permissões corretas (storage, tabs, scripting, host YouTube)
- [x] **SCAF-02**: Content script injeta em páginas YouTube Live com `all_frames: true`
- [x] **SCAF-03**: Popup renderiza ao clicar no ícone da extensão

### DOM

- [x] **DOM-01**: Content script encontra o campo de input do YouTube Live chat
- [x] **DOM-02**: Content script insere texto no campo e aciona o envio (submit)
- [x] **DOM-03**: Content script detecta quando não está em uma live com chat disponível e reporta ao popup

### Storage

- [x] **STOR-01**: Listas de mensagens são persistidas em chrome.storage.local
- [x] **STOR-02**: Configurações de timing e modo são persistidas em chrome.storage.local
- [x] **STOR-03**: Estado de execução (rodando/parado) é persistido em chrome.storage.local

### Listas

- [x] **LIST-01**: Usuário pode criar uma lista nomeada
- [x] **LIST-02**: Usuário pode renomear uma lista
- [x] **LIST-03**: Usuário pode deletar uma lista
- [x] **LIST-04**: Usuário pode adicionar mensagem a uma lista
- [x] **LIST-05**: Usuário pode editar uma mensagem existente na lista
- [x] **LIST-06**: Usuário pode remover mensagem de uma lista
- [x] **LIST-07**: Usuário pode reordenar mensagens (mover para cima/baixo)
- [x] **LIST-08**: Usuário pode exportar uma lista como arquivo JSON
- [x] **LIST-09**: Usuário pode importar uma lista a partir de arquivo JSON

### Config

- [x] **CONF-01**: Usuário pode definir mensagens por minuto (sem limite fixo)
- [x] **CONF-02**: Usuário pode definir variância de timing em percentual (ex: ±30%)
- [x] **CONF-03**: Usuário pode selecionar modo de envio: aleatório simples, ponderado ou sequencial
- [x] **CONF-04**: No modo ponderado, usuário pode definir peso por mensagem
- [x] **CONF-05**: Usuário pode selecionar qual lista está ativa para envio

### Loop

- [x] **LOOP-01**: Content script executa loop de envio com setTimeout (nunca setInterval, nunca no service worker)
- [x] **LOOP-02**: Intervalo entre envios aplica variância aleatória ao valor base
- [x] **LOOP-03**: Modo aleatório seleciona mensagem com probabilidade uniforme
- [x] **LOOP-04**: Modo ponderado seleciona mensagem proporcionalmente ao peso definido
- [x] **LOOP-05**: Modo sequencial envia mensagens na ordem da lista, em loop

### Controles

- [x] **CTRL-01**: Usuário pode iniciar o envio automático pelo popup
- [x] **CTRL-02**: Usuário pode parar o envio automático pelo popup
- [x] **CTRL-03**: Popup exibe status atual (rodando / parado)
- [x] **CTRL-04**: Popup exibe status de conexão com o chat (encontrado / não encontrado)
- [x] **CTRL-05**: Popup exibe preview da próxima mensagem a ser enviada
- [x] **CTRL-06**: Popup exibe aviso quando taxa de envio está acima do limiar seguro

## v1.1 Requirements — State & Multi-Tab

### Multi-Tab

- [x] **TAB-01**: Content script armazena estado de execução por tab ID no storage (`tab_state_${tabId}`)
- [x] **TAB-02**: Config (msgs/min, variância, modo, lista ativa) é armazenada por tab ID no storage (`tab_config_${tabId}`)
- [x] **TAB-03**: Múltiplas tabs do YouTube Live podem rodar loops independentes simultaneamente sem conflito
- [x] **TAB-04**: Background script limpa estado do storage quando uma tab é fechada (chrome.tabs.onRemoved)
- [x] **TAB-05**: Listas de mensagens permanecem globais (não vinculadas a tab ID)

### Popup Sync

- [x] **SYNC-01**: Popup lê estado rodando/parado do storage ao abrir, mostrando estado real da tab ativa
- [x] **SYNC-02**: Popup lê status do chat (encontrado/não encontrado) do storage ao abrir
- [x] **SYNC-03**: Popup escuta chrome.storage.onChanged para atualizar UI em tempo real enquanto aberto

### Shortcut

- [x] **SHORT-01**: Usuário pode iniciar/parar o envio com atalho de teclado (chrome.commands)
- [x] **SHORT-02**: Atalho funciona com popup fechado (handler no background script)

### Visual Identity

- [x] **VIS-01**: Popup usa paleta de cores definida via Tailwind v4 `@theme` (secondary `#5cbcae`, tertiary `#eb894f`, highlight, text-highlight)
- [x] **VIS-02**: Nenhuma referência a classes `blue-*` do Tailwind permanece nos componentes do popup
- [x] **VIS-03**: Ícone da extensão usa um único `icon.ico` como base; badge colorido (dot) é composto em runtime via OffscreenCanvas com cores por status (amarelo=rodando, verde=pronto, vermelho=erro; sem dot em tabs não-YouTube)

## v1.1 GA Requirements — Analytics

### Analytics — Infraestrutura

- [x] **ANLX-01**: `measurement_id` e `api_secret` são hardcoded em arquivo de config dedicado (`src/shared/ga-config.ts`)
- [x] **ANLX-02**: `client_id` é gerado uma única vez via `crypto.randomUUID()` e persistido permanentemente em `chrome.storage.local`
- [x] **ANLX-03**: `session_id` (Unix timestamp em ms) é gerado no início de cada sessão por tab e persistido em `chrome.storage.local` (sobrevive reinício do service worker)
- [x] **ANLX-04**: Todas as chamadas GA4 são feitas exclusivamente pelo background service worker via `fetch()` — content script nunca chama `fetch()` para google-analytics.com
- [x] **ANLX-05**: `host_permissions` para `https://www.google-analytics.com/*` é adicionado ao manifest.json

### Analytics — Eventos

- [x] **ANLX-06**: Evento `pimb_session_start` é disparado ao iniciar o envio com parâmetros: `msgs_per_min`, `variance_pct`, `mode`, `active_list_name`
- [x] **ANLX-07**: Evento `pimb_session_stop` é disparado ao parar o envio (popup, shortcut ou tab close) com parâmetros: `duration_ms`, `messages_sent_count`
- [x] **ANLX-08**: Evento `pimb_message_sent` é disparado após cada mensagem enviada com sucesso com parâmetros: `message_text` (truncado 96 chars), `mode`, `message_index`
- [x] **ANLX-09**: Evento `pimb_error` é disparado em falhas do loop com parâmetro: `error_type` (valores: `dom_not_found`, `send_failed`, `slow_mode`, `max_retries_exceeded`)

## v2 Requirements

### Automação avançada

- **ADV-01**: Resposta automática a comentários recebidos na live
- **ADV-02**: Modo de comentários em posts/vídeos (não live)
- **ADV-03**: Agendamento por horário fixo do relógio

### Multi-plataforma

- **PLAT-01**: Suporte a Twitch Live chat
- **PLAT-02**: Suporte a TikTok Live
- **PLAT-03**: Suporte a Instagram Live

## Out of Scope

| Feature | Reason |
|---------|--------|
| Backend / servidor | Tudo local por design |
| chrome.storage.sync | Quota 8KB/item — listas excedem; usar local |
| Loop no service worker | MV3 termina após ~30s — seria silencioso e quebraria tudo |
| Múltiplas listas ativas simultâneas | UX ambíguo sem benefício claro |
| Drag-and-drop para reordenar | Complexidade alta; up/down suficiente para v1 |
| Popup listando todas as tabs ativas | UX desnecessariamente complexa; tab ativa é suficiente |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SCAF-01 | Phase 1 | Complete |
| SCAF-02 | Phase 1 | Complete |
| SCAF-03 | Phase 1 | Complete |
| DOM-01 | Phase 1 | Complete |
| DOM-02 | Phase 1 | Complete |
| DOM-03 | Phase 1 | Complete |
| STOR-01 | Phase 2 | Complete |
| STOR-02 | Phase 2 | Complete |
| STOR-03 | Phase 2 | Complete |
| LOOP-01 | Phase 2 | Complete |
| LOOP-02 | Phase 2 | Complete |
| LOOP-03 | Phase 2 | Complete |
| LOOP-04 | Phase 2 | Complete |
| LOOP-05 | Phase 2 | Complete |
| CTRL-01 | Phase 2 | Complete |
| CTRL-02 | Phase 2 | Complete |
| LIST-01 | Phase 3 | Complete |
| LIST-02 | Phase 3 | Complete |
| LIST-03 | Phase 3 | Complete |
| LIST-04 | Phase 3 | Complete |
| LIST-05 | Phase 3 | Complete |
| LIST-06 | Phase 3 | Complete |
| LIST-07 | Phase 3 | Complete |
| LIST-08 | Phase 3 | Complete |
| LIST-09 | Phase 3 | Complete |
| CONF-01 | Phase 3 | Complete |
| CONF-02 | Phase 3 | Complete |
| CONF-03 | Phase 3 | Complete |
| CONF-04 | Phase 3 | Complete |
| CONF-05 | Phase 3 | Complete |
| CTRL-03 | Phase 3 | Complete |
| CTRL-04 | Phase 3 | Complete |
| CTRL-05 | Phase 3 | Complete |
| CTRL-06 | Phase 3 | Complete |
| TAB-01 | Phase 4 | Complete |
| TAB-02 | Phase 4 | Complete |
| TAB-03 | Phase 4 | Complete |
| TAB-04 | Phase 4 | Complete |
| TAB-05 | Phase 4 | Complete |
| SYNC-01 | Phase 4 | Complete |
| SYNC-02 | Phase 4 | Complete |
| SYNC-03 | Phase 4 | Complete |
| SHORT-01 | Phase 5 | Complete |
| SHORT-02 | Phase 5 | Complete |
| VIS-01 | Phase 6 | Complete |
| VIS-02 | Phase 6 | Complete |
| VIS-03 | Phase 6 | Complete |
| ANLX-01 | Phase 9 | Complete |
| ANLX-02 | Phase 9 | Complete |
| ANLX-03 | Phase 9 | Complete |
| ANLX-04 | Phase 9 | Complete |
| ANLX-05 | Phase 9 | Complete |
| ANLX-06 | Phase 10 | Complete |
| ANLX-07 | Phase 10 | Complete |
| ANLX-08 | Phase 10 | Complete |
| ANLX-09 | Phase 10 | Complete |

**Coverage:**
- v1.0 requirements: 35 total — mapped: 35 ✓
- v1.1 requirements: 13 total — mapped: 13 ✓
- v1.1 GA requirements: 9 total — mapped: 9 ✓
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-13*
*Last updated: 2026-03-20 after v1.1 GA roadmap creation (phases 9-10)*
