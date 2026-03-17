# Requirements: Pimbalizador

**Defined:** 2026-03-13
**Core Value:** Comentários chegam na live de forma automática, com timing variável e seleção configurável, sem o usuário precisar fazer nada após iniciar.

## v1 Requirements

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
- [ ] **CTRL-03**: Popup exibe status atual (rodando / parado)
- [ ] **CTRL-04**: Popup exibe status de conexão com o chat (encontrado / não encontrado)
- [ ] **CTRL-05**: Popup exibe preview da próxima mensagem a ser enviada
- [x] **CTRL-06**: Popup exibe aviso quando taxa de envio está acima do limiar seguro
- [ ] **CTRL-07**: Usuário pode iniciar/parar com atalho de teclado (chrome.commands)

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
| CTRL-03 | Phase 3 | Pending |
| CTRL-04 | Phase 3 | Pending |
| CTRL-05 | Phase 3 | Pending |
| CTRL-06 | Phase 3 | Complete |
| CTRL-07 | Phase 3 | Pending |

**Coverage:**
- v1 requirements: 34 total
- Mapped to phases: 34
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-13*
*Last updated: 2026-03-13 after roadmap creation (coarse granularity: 7 research phases compressed to 3)*
