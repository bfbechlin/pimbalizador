# Phase 9: Analytics Foundation - Context

**Gathered:** 2026-03-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Criar a plumbing GA4: módulo `analytics.ts` puro e testável, persistência de `client_id` e `session_id` no storage, roteamento de todas as chamadas GA4 exclusivamente pelo background service worker, e adição de `host_permissions` para google-analytics.com no manifest. Nenhum evento de domínio é disparado nesta fase — só a infraestrutura.

</domain>

<decisions>
## Implementation Decisions

### Dev/prod endpoint
- O endpoint GA4 (debug vs produção) é controlado pelo flag `debug` existente em `StorageSchema`
- Se `debug === true` → `/debug/mp/collect` (DebugView, não armazena dados)
- Se `debug === false` → `/mp/collect` (produção, dados persistidos no GA4)
- O flag `debug` já é persistido em `chrome.storage.local` — nenhuma mudança de storage necessária
- O `analytics.ts` lê `debug` do storage para decidir o endpoint a cada chamada

### Falha de analytics
- Falhas de fetch GA4 são silenciosas em produção — a extensão nunca quebra por causa de analytics
- Se `debug === true`, loga o erro via `console.error` no contexto do background service worker
- Nenhuma notificação ao usuário em nenhum caso

### client_id initialization
- Eager: gerado e persistido no `chrome.runtime.onInstalled` + `chrome.runtime.onStartup`
- `crypto.randomUUID()` nativo — sem dependências externas
- Chave de storage: `ga_client_id` (string dinâmica, fora do `StorageSchema` tipado — mesmo padrão das chaves `tab_*`)
- Nunca regenerado após criação; sobrevive reinstalações via `chrome.storage.local`

### session_id
- Gerado no momento do START por tab, como Unix timestamp em ms (`Date.now()`)
- Chave de storage: `tab_session_${tabId}` (padrão `tab_*` existente)
- Persistido imediatamente via `setTabStorageKey` — sobrevive restart do service worker
- Removido junto com as outras chaves `tab_*` quando a tab é fechada (`chrome.tabs.onRemoved`)

### Arquitetura de roteamento
- Todo fetch GA4 vive em `src/shared/analytics.ts` e é chamado APENAS do background
- Content script NUNCA chama fetch para google-analytics.com — bloqueado pelo CSP do YouTube
- Content script enviará `ANALYTICS_EVENT` via `chrome.runtime.sendMessage` ao background (Phase 10)
- `analytics.ts` é puro: sem imports de APIs Chrome, totalmente testável com Vitest + fetch mockado

### Claude's Discretion
- Estrutura interna de funções em `analytics.ts` (`buildPayload`, `sendEvent`, etc.)
- Nomenclatura das chaves de storage GA (`ga_client_id` definido acima, mas formato do payload é livre)
- Estratégia de `engagement_time_msec` (pode ser delta desde último evento ou fixo por evento)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §v1.1 GA Requirements — ANLX-01 a ANLX-05 (escopo desta fase)

### Research
- `.planning/research/SUMMARY.md` — Arquitetura GA4 + pitfalls críticos (CSP, SW lifecycle, silent failures)
- `.planning/research/STACK.md` — Stack: zero novas dependências, fetch nativo, crypto.randomUUID
- `.planning/research/ARCHITECTURE.md` — Fluxo de dados, build order, módulos a criar/modificar

### Guia de setup
- `docs/ga4-setup.md` — Referência para measurement_id e api_secret (hardcoded em ga-config.ts)

No external specs — requirements and architecture fully captured above.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/shared/storage.ts`: `getTabStorageKey` / `setTabStorageKey` — usados para `ga_client_id` e `tab_session_N` (mesma assinatura de string key)
- `src/shared/types.ts`: `tabStateKey`, `tabConfigKey`, `tabChatKey` — padrão para definir `tabSessionKey(tabId)` helper
- `src/shared/messages.ts`: `ToBackground` union — adicionar `ANALYTICS_EVENT` aqui (Phase 10, mas definir o tipo em Phase 9)

### Established Patterns
- Storage de chaves dinâmicas: `getTabStorageKey<V>(string)` / `setTabStorageKey(string, unknown)` — não tipadas no `StorageSchema`, padrão estabelecido no Phase 4
- `chrome.tabs.onRemoved` no background já limpa `tab_state_N`, `tab_config_N`, `tab_chat_N` — adicionar `tab_session_N` à mesma lista
- Debug flag: `getStorageKey('debug')` lido no background — mesmo padrão para o `analytics.ts`

### Integration Points
- `src/background/index.ts`: adicionar `chrome.runtime.onInstalled` + `onStartup` para eager init do `client_id`
- `src/background/index.ts`: `chrome.tabs.onRemoved` listener existente — adicionar `tabSessionKey(tabId)` ao `removeTabStorageKeys`
- `manifest.json`: adicionar `"https://www.google-analytics.com/*"` ao `host_permissions`
- `src/shared/ga-config.ts` (NOVO): `measurement_id` + `api_secret` hardcoded
- `src/shared/analytics.ts` (NOVO): funções puras GA4, importadas apenas pelo background

</code_context>

<specifics>
## Specific Ideas

- O flag `debug` existente (StorageSchema) serve como chave para alternar endpoint GA4 — sem config adicional, sem campos novos no AdminView
- `ga_client_id` deve sobreviver à reinstalação da extensão (chrome.storage.local persiste entre reinstalações do mesmo perfil Chrome)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 09-analytics-foundation*
*Context gathered: 2026-03-20*
