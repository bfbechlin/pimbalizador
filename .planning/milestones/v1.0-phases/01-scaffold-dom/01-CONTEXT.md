# Phase 1: Scaffold + DOM - Context

**Gathered:** 2026-03-14
**Status:** Ready for planning

<domain>
## Phase Boundary

Extension instala no Chrome, injeta no YouTube Live, e prova que consegue enviar uma mensagem no chat. Sem UI completa, sem loop, sem storage — só o scaffold MV3 funcional e a interação com o DOM do YouTube validada.

</domain>

<decisions>
## Implementation Decisions

### Detecção de Live

- Detectar por presença do elemento `#live-chat-message-input` (`<yt-live-chat-message-input-renderer id="live-chat-message-input">`) no DOM
- Sem filtro por URL pattern — YouTube não usa padrão consistente de URL para lives
- Usar polling com retry para aguardar o DOM carregar (YouTube é SPA e o chat pode demorar)
- MutationObserver para detectar navegação SPA sem reload de página

### Estratégia de Seleção de Elementos (crítico)

- YouTube faz obfuscation nos elementos filhos — class names e estrutura mudam sem aviso
- **Estratégia: try-and-error dentro de `yt-live-chat-message-input-renderer`** — tentar múltiplos seletores candidatos até encontrar o input interagível
- Isolar toda lógica de seleção em `selector.ts` — quando o YouTube quebrar, só esse arquivo precisa mudar
- Preferir atributos semânticos (`#live-chat-message-input`, `[contenteditable]`, `id`, aria roles) sobre class names ofuscados
- Testar fallbacks em ordem de prioridade

### Popup na Phase 1

- Botão "Enviar mensagem de teste" para validar DOM interaction manualmente durante desenvolvimento
- Status de conexão básico já presente: "Ativo" / "Chat não encontrado" / "Erro"
- Estrutura mínima — não montar a UI completa ainda

### Feedback de Erro

- **Badge no ícone da extensão** + **texto no popup** (ambos)
- Estados: "Ativo" / "Chat não encontrado" / "Erro"
- **Debug mode**: flag que ativa logs verbosos (seletor tentado, erro exato, iframe status)
- **Modo padrão**: mensagens simples sem detalhes técnicos

### Permissões do Manifest

- `host_permissions: ["*://*.youtube.com/*"]` — escopo estreito, só YouTube
- Permissões declaradas: `storage`, `tabs`, `scripting`
- `all_frames: true` no content script (chat pode estar em iframe)

### Claude's Discretion

- Implementação exata do polling (interval, número de tentativas)
- Algoritmo de prioridade dos seletores candidatos dentro do `yt-live-chat-message-input-renderer`
- Método de envio: execCommand('insertText') vs InputEvent — testar em runtime e usar o que funcionar

</decisions>

<specifics>
## Specific Ideas

- O usuário forneceu o HTML real do YouTube Live chat: `<yt-live-chat-message-input-renderer id="live-chat-message-input">` é o âncora confiável para detecção
- A ofuscação do YouTube é o risco central — a arquitetura de `selector.ts` como módulo isolado existe especificamente para sobreviver a atualizações do YouTube
- Debug mode é um requisito explícito, não um nice-to-have

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets

- Nenhum — projeto greenfield

### Established Patterns

- Nenhum ainda — Phase 1 estabelece os padrões

### Integration Points

- `selector.ts` será consumido por `sender.ts` (Phase 1) e pelo loop (Phase 2)
- Status de conexão do content script será consumido pelo popup (Phase 1 básico, Phase 3 completo)
- Debug mode flag virá de `chrome.storage.local` (schema definido na Phase 2, mas flag pode ser hardcoded no Phase 1)

</code_context>

<deferred>
## Deferred Ideas

- Nenhuma — discussão permaneceu dentro do escopo da Phase 1

</deferred>

---

*Phase: 01-scaffold-dom*
*Context gathered: 2026-03-14*
