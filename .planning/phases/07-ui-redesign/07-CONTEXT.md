# Phase 7: UI Redesign - Context

**Gathered:** 2026-03-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Refatoração completa da interface do popup — estrutura, layout, componentes e visual de todas as abas (Controle, Mensagens, Admin). Sem novas funcionalidades além das listadas abaixo (export/import de listas migra para aba Mensagens como nova feature desta fase).

</domain>

<decisions>
## Implementation Decisions

### Paleta de cores
- secondary: `#5cbcae` (primário interativo — botões de ação, tab ativa, running state)
- tertiary: `#eb894f` (destrutivo/aviso — botão parar, alertas)
- highlight: `rgba(92, 188, 174, 0.15)` (fundo de itens selecionados)
- textHighlight: `#eb894f44` (texto destacado)

### Referência visual (mockup)
- O mockup é a referência principal para Controle e Mensagens
- Seguir fielmente: seções com cabeçalhos uppercase, inputs com +/− steppers, botão CTA grande, lista colapsável com botões de ação
- **Sem double container**: o mockup mostra uma borda em volta do conteúdo que NÃO deve ser implementada — o conteúdo fica direto no popup sem card wrapping extra

### Aba "Controle" — estrutura
- Cabeçalho: "PAINEL DE CONTROLE" (uppercase, pequeno, cinza)
- Avatar de status: círculo sólido (sem ícone interno) + label "STATUS [ESTADO]" abaixo
  - Cinza: parado/desativado
  - `#5cbcae` (secondary): rodando
  - `#ef4444` (vermelho): erro / chat não encontrado
- Linha de conexão: "Nenhuma conexão de chat ⓘ" (ou estado atual do chat)
- Seção "CONFIGURAÇÕES DO BOT" com três colunas: Velocidade ⓘ, Variação % ⓘ, Modo ⓘ
  - Inputs numéricos com botões +/− (não inputs nativos simples)
  - Modo: dropdown customizado com ícones (ver abaixo)
- Lista Ativa: chips com múltipla seleção (mantido — não é dropdown)
- Botão CTA grande: "INICIAR BOT (ATIVAR)" / "PARAR BOT (DESATIVAR)"
- Rodapé: hint do atalho de teclado

### Dropdown de Modo (customizado)
- Implementado em Preact com signal — div + ul, fecha ao clicar fora
- Ícones unicode (sem biblioteca):
  - ⊞ Aleatório
  - ↕ Sequencial
  - ⚖ Ponderado (ou similar)

### Aba "Mensagens" (renomeada de "Listas")
- Cabeçalho: "GERENCIADOR DE MENSAGENS" + badge "• NÃO SALVO" quando dirty
- Listas colapsáveis: ▼/▶ + nome + dot de status (verde=tem mensagens)
- Mensagens com botões de ação: ≡ (drag handle futuro), ↑ ↓ (reordenar), 🗑 (deletar)
- Campo "Nova mensagem..." + botão "Adicionar" (azul/secondary)
- Seção "CRIAR NOVA LISTA": input + botão "Criar Lista"
- **Nova feature**: botões de Export/Import de backup JSON ficam NESTA aba (não em Admin)

### Aba "Admin"
- Mesma estrutura visual das outras abas (cabeçalho uppercase, seções)
- Conteúdo:
  - Informações do app (versão, descrição)
  - Ativação/desativação de debug mode
  - Reset de dados (botão destrutivo com confirmação)
- Export/Import JSON de listas migra para aba Mensagens

### Badge do ícone na toolbar do Chrome
- Aplicar o mesmo esquema de cores do avatar de status:
  - Cinza: tab sem YouTube ou parado sem chat
  - `#5cbcae`: rodando
  - `#ef4444`: erro / chat não encontrado
- Remove a cor amarela (#facc15) atual — substituída por cinza (parado) e secondary (rodando)

### Claude's Discretion
- Exato tamanho e espaçamento dos botões +/−
- Animação/transição do dropdown customizado
- Exato ícone do modo Ponderado (⚖ ou similar)
- Drag handle (≡) é visual apenas nesta fase — funcionalidade de drag futura

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Codebase atual (ler antes de planejar)
- `src/popup/App.tsx` — estrutura de tabs, SaveStatus, PasswordGate, lógica de navegação
- `src/popup/views/ControlView.tsx` — view atual de controle
- `src/popup/views/ListsView.tsx` — view atual de listas (será renomeada para Mensagens)
- `src/popup/views/AdminView.tsx` — view atual de admin
- `src/popup/views/ConfigView.tsx` — configurações (velocidade, variância, modo, lista ativa)
- `src/background/index.ts` — badge do ícone na toolbar (applyIcon, getDotColor)
- `src/styles/index.css` — tokens @theme do Tailwind v4

### Mockup de referência
- O mockup foi fornecido pelo usuário como imagem — decisões extraídas estão integralmente neste CONTEXT.md

No external specs — requirements fully captured in decisions above.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `openPopover` signal em ConfigView: padrão de popover com hover — pode ser generalizado
- `SaveStatus` component em App.tsx: badge de status com dot colorido — padrão reutilizável
- `tabBtn` function em App.tsx: botão de tab com estado ativo — será refatorado

### Established Patterns
- Signals do Preact (`@preact/signals`) para estado reativo — continuar usando
- Tailwind v4 `@theme` com tokens `secondary`, `tertiary`, `highlight`, `text-highlight` — já definidos
- `sendToContent` para comunicação popup→content script

### Integration Points
- `runState`, `chatStatus`, `config`, `lists`, `activeLists` de `src/popup/state.ts` — dados para o avatar e controles
- `setConfig` de state — para inputs de velocidade/variância/modo
- `chrome.commands.getAll` — hint do atalho no rodapé do ControlView

</code_context>

<specifics>
## Specific Ideas

- Mockup fornecido pelo usuário como referência visual principal — seguir fielmente para Controle e Mensagens
- "Sem double container" — o popup em si já tem borda; o conteúdo interno não precisa de card wrapper adicional
- Tab "Listas" renomeada para "Mensagens" (label visível e variável `activeView`)

</specifics>

<deferred>
## Deferred Ideas

- Drag & drop de mensagens — o ≡ é visual apenas; funcionalidade de arrastar é fase futura
- Busca/filtro de mensagens — nova funcionalidade, fase futura

</deferred>

---

*Phase: 07-ui-redesign*
*Context gathered: 2026-03-18*
