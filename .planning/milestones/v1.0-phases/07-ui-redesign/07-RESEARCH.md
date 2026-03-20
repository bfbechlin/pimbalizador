# Phase 7: UI Redesign - Research

**Researched:** 2026-03-18
**Domain:** Preact + Tailwind v4 component redesign (Chrome extension popup)
**Confidence:** HIGH

## Summary

This phase is a complete visual overhaul of all three popup tabs (Controle, Mensagens, Admin). The full design contract is already captured in `07-UI-SPEC.md` and `07-CONTEXT.md` — no external design decisions remain open. The stack is locked: Preact with signals, Tailwind v4 `@theme` tokens, zero external component libraries, unicode-only icons.

The main implementation work is: (1) restructuring ControlView to match the mockup layout (status avatar, stepper inputs, custom mode dropdown, large CTA), (2) renaming ListsView to MensagensView and adding Export/Import buttons, (3) updating AdminView to the new section structure, (4) updating App.tsx tabs nav and the dark theme, (5) updating badge color logic in background/index.ts to remove yellow.

The existing test suite covers background, state, content, and shared modules — none cover popup components (Preact rendering). No new tests are required for this phase; the UI changes are visual-only with no logic changes to tested modules.

**Primary recommendation:** Implement tab by tab in the order Controle → Mensagens → Admin → badge colors, treating `07-UI-SPEC.md` as the authoritative spec for every pixel decision.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Paleta de cores**
- secondary: `#5cbcae` (primario interativo — botoes de acao, tab ativa, running state)
- tertiary: `#eb894f` (destrutivo/aviso — botao parar, alertas)
- highlight: `rgba(92, 188, 174, 0.15)` (fundo de itens selecionados)
- textHighlight: `#eb894f44` (texto destacado)

**Referencia visual (mockup)**
- O mockup e a referencia principal para Controle e Mensagens
- Seguir fielmente: secoes com cabecalhos uppercase, inputs com +/− steppers, botao CTA grande, lista colapsavel com botoes de acao
- Sem double container: o conteudo fica direto no popup sem card wrapping extra

**Aba "Controle" — estrutura**
- Cabecalho: "PAINEL DE CONTROLE" (uppercase, pequeno, cinza)
- Avatar de status: circulo solido (sem icone interno) + label "STATUS [ESTADO]" abaixo
  - Cinza: parado/desativado
  - `#5cbcae` (secondary): rodando
  - `#ef4444` (vermelho): erro / chat nao encontrado
- Linha de conexao: "Nenhuma conexao de chat (i)" (ou estado atual do chat)
- Secao "CONFIGURACOES DO BOT" com tres colunas: Velocidade (i), Variacao % (i), Modo (i)
  - Inputs numericos com botoes +/− (nao inputs nativos simples)
  - Modo: dropdown customizado com icones (ver abaixo)
- Lista Ativa: chips com multipla selecao (mantido — nao e dropdown)
- Botao CTA grande: "INICIAR BOT (ATIVAR)" / "PARAR BOT (DESATIVAR)"
- Rodape: hint do atalho de teclado

**Dropdown de Modo (customizado)**
- Implementado em Preact com signal — div + ul, fecha ao clicar fora
- Icones unicode (sem biblioteca): ⊞ Aleatorio, ↕ Sequencial, ⚖ Ponderado (ou similar)

**Aba "Mensagens" (renomeada de "Listas")**
- Cabecalho: "GERENCIADOR DE MENSAGENS" + badge "• NAO SALVO" quando dirty
- Listas colapsaveis: ▼/▶ + nome + dot de status (verde=tem mensagens)
- Mensagens com botoes de acao: ≡ (drag handle futuro), ↑ ↓ (reordenar), 🗑 (deletar)
- Campo "Nova mensagem..." + botao "Adicionar" (azul/secondary)
- Secao "CRIAR NOVA LISTA": input + botao "Criar Lista"
- Nova feature: botoes de Export/Import de backup JSON ficam NESTA aba (nao em Admin)

**Aba "Admin"**
- Mesma estrutura visual das outras abas (cabecalho uppercase, secoes)
- Conteudo: informacoes do app (versao, descricao), debug mode, reset de dados
- Export/Import JSON de listas migra para aba Mensagens

**Badge do icone na toolbar do Chrome**
- Cinza: tab sem YouTube ou parado sem chat
- `#5cbcae`: rodando
- `#ef4444`: erro / chat nao encontrado
- Remove a cor amarela (#facc15) atual

### Claude's Discretion
- Exato tamanho e espacamento dos botoes +/−
- Animacao/transicao do dropdown customizado
- Exato icone do modo Ponderado (⚖ ou similar)
- Drag handle (≡) e visual apenas nesta fase — funcionalidade de drag futura

### Deferred Ideas (OUT OF SCOPE)
- Drag & drop de mensagens — o ≡ e visual apenas; funcionalidade de arrastar e fase futura
- Busca/filtro de mensagens — nova funcionalidade, fase futura
</user_constraints>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Preact | already installed | UI rendering | Project standard |
| @preact/signals | already installed | Reactive state | Project standard — used in all existing views |
| Tailwind v4 | already installed | Styling via @theme tokens | Project standard, tokens already defined in index.css |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| preact/hooks | already installed | useEffect, useState, useRef | For side effects and local component state |
| chrome.commands | browser API | Shortcut label in footer | Already used in ControlView |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hand-built stepper | `<input type=number>` | Native input has browser-default up/down arrows, no consistent styling across OS; hand-built gives exact visual match to mockup |
| Signal for dropdown | useRef + useState | Signal avoids re-render coupling; consistent with codebase pattern |
| Unicode icons | Lucide/Heroicons | External library would violate locked decision |

**Installation:** none required — all dependencies already present.

---

## Architecture Patterns

### Recommended Project Structure

```
src/popup/
├── App.tsx                    — tab nav (rename 'listas' → 'mensagens'), dark theme wrapper
├── state.ts                   — unchanged (no logic changes)
├── views/
│   ├── ControlView.tsx        — full rewrite to mockup layout
│   ├── MensagensView.tsx      — renamed + export/import added (was ListsView.tsx)
│   ├── AdminView.tsx          — visual refresh + app info section
│   └── ConfigView.tsx         — merged into ControlView (stepper inputs, custom dropdown)
├── components/
│   ├── MessageRow.tsx         — updated: add ≡ handle, change action buttons to ↑ ↓ 🗑
│   ├── StepperInput.tsx       — new: [−] [value] [+] component
│   ├── ModeDropdown.tsx       — new: custom dropdown with unicode icons + signal state
│   └── StatusAvatar.tsx       — new: 48px circle + label, color per state
└── styles/index.css           — no changes needed (tokens already correct)
```

### Pattern 1: Stepper Input Component
**What:** Displays [−] [value] [+] with clamped numeric value, no native input arrows.
**When to use:** Velocidade and Variacao % fields in ControlView.
**Example:**
```typescript
// Pattern: signal or prop-driven, calls setConfig on change
function StepperInput({ value, min, max, onChange, disabled }: StepperProps) {
  return (
    <div class="flex items-center gap-1">
      <button
        type="button"
        class="w-7 h-7 flex items-center justify-center bg-zinc-700 rounded text-gray-300 hover:bg-zinc-600 disabled:opacity-40"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
      >−</button>
      <span class="w-8 text-center text-sm">{value}</span>
      <button
        type="button"
        class="w-7 h-7 flex items-center justify-center bg-zinc-700 rounded text-gray-300 hover:bg-zinc-600 disabled:opacity-40"
        onClick={() => max !== undefined ? onChange(Math.min(max, value + 1)) : onChange(value + 1)}
        disabled={disabled}
      >+</button>
    </div>
  );
}
```

### Pattern 2: Custom Mode Dropdown
**What:** Signal-driven div+ul dropdown that closes on outside click.
**When to use:** Modo field in ControlView.
**Example:**
```typescript
// Source: existing openPopover pattern in ConfigView.tsx, generalized
const openDropdown = signal(false);

function ModeDropdown({ value, onChange, disabled }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openDropdown.value) return;
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) openDropdown.value = false;
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [openDropdown.value]);

  // OPTIONS: [{ value: 'random', icon: '⊞', label: 'Aleatorio' }, ...]
}
```

### Pattern 3: Status Avatar
**What:** 48px solid circle whose color reflects runState + chatStatus; label below.
**When to use:** Top of ControlView.
**Color logic:**
- `runState === 'running'` → `bg-secondary` (#5cbcae)
- `chatStatus === 'not-found' || chatStatus === 'error'` → `bg-red-500`
- otherwise → `bg-zinc-500` (gray / stopped)

### Pattern 4: Export/Import Migration to MensagensView
**What:** Move export/import file I/O buttons from AdminView into MensagensView.
**Logic to port:** exportList/importList are in `state.ts` — the Blob download and FileReader are currently in ListsView-adjacent code. Move the trigger buttons and their handlers into MensagensView.
**Note:** `importList` and `exportList` functions already exist in state.ts — only the UI placement changes.

### Anti-Patterns to Avoid
- **Double container:** No extra `<div class="border rounded p-3">` wrapper around tab content — content renders directly in popup body.
- **Native `<select>` for Modo:** Locked decision requires custom dropdown — do not use `<select>`.
- **Native `<input type=number>` for steppers:** Renders browser-default spin arrows — use StepperInput component instead.
- **Yellow badge color:** Remove `#facc15` from `getDotColor` in background/index.ts — replace with gray (stopped) and `#5cbcae` (running).
- **Keeping "Listas" label:** Tab label and `View` type must change to 'mensagens' / 'Mensagens'.
- **Keeping Export/Import in AdminView:** These buttons belong in MensagensView per locked decision.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Outside-click detection | Custom event bus | `document.addEventListener('click', handler)` in useEffect with cleanup | Standard browser pattern, already proven in codebase |
| File download (export) | Fetch/XHR | `URL.createObjectURL(new Blob([json]))` + `<a download>` click | No server, purely client-side; this pattern already works in existing export |
| File read (import) | Manual binary parsing | `FileReader.readAsText` | Already implemented in existing import flow |
| Dark theme | Custom CSS variables | Tailwind v4 `bg-zinc-900`, `bg-zinc-800` utility classes | Design spec uses zinc scale, already in Tailwind |

---

## Common Pitfalls

### Pitfall 1: ConfigView Becomes Dead Code
**What goes wrong:** ConfigView.tsx is currently embedded inside ControlView. If ControlView is rewritten inline (absorbing stepper + dropdown), ConfigView becomes unused but stays in the file tree.
**How to avoid:** Delete ConfigView.tsx as part of the refactor — do not leave orphaned files.
**Warning signs:** Import of ConfigView remains in ControlView after rewrite.

### Pitfall 2: Signal Scope Leaks Between Tabs
**What goes wrong:** Module-level signals in ListsView (`expandedId`, `showNewInput`, etc.) persist across tab switches because the component is not unmounted — it's conditionally rendered with `{!showPassword && activeView === 'mensagens' && <MensagensView />}`.
**Why it happens:** Preact conditional rendering unmounts the component, so signals reset — this is safe. BUT module-level signals (declared outside the component) persist for the lifetime of the popup. This is the existing behavior and should be preserved.
**How to avoid:** Keep collapsible state (`expandedId`) as a module-level signal in MensagensView — same pattern as ListsView.

### Pitfall 3: `activeView` Type Union Needs Updating
**What goes wrong:** `App.tsx` defines `type View = 'controle' | 'listas' | 'admin'`. Renaming the tab to 'mensagens' without updating this type causes TypeScript errors everywhere.
**How to avoid:** Update the type to `'controle' | 'mensagens' | 'admin'` and rename the `ListsView` import to `MensagensView`.

### Pitfall 4: Badge Yellow Color Left in getDotColor
**What goes wrong:** `background/index.ts` `getDotColor` returns `#facc15` for running state. Leaving it unchanged means the badge still shows yellow even after popup is redesigned.
**How to avoid:** Change `getDotColor` to return `#5cbcae` for running and gray (`#9ca3af` or `#71717a`) for stopped-with-chat.

### Pitfall 5: Popup Width Constraint
**What goes wrong:** Three-column config row (Velocidade | Variacao | Modo) may overflow at 380px width if stepper buttons are too wide.
**How to avoid:** Stepper button minimum is 28px per UI-SPEC; value display is centered fixed-width (`w-8` = 32px). Total per column ≈ 88px × 3 = 264px + gaps fits within 380px. Verify in browser at actual popup width during implementation.

### Pitfall 6: Import of Renamed File
**What goes wrong:** If ListsView.tsx is renamed to MensagensView.tsx, any import in App.tsx still pointing to `./views/ListsView` will fail at build time.
**How to avoid:** Update import in App.tsx in the same commit as the file rename.

---

## Code Examples

### Status Avatar Color Logic
```typescript
// Derived from chatStatus + runState signals in state.ts
function getAvatarColor(runState: 'running' | 'stopped', chatStatus: ChatStatus): string {
  if (runState === 'running') return 'bg-secondary';
  if (chatStatus === 'not-found' || chatStatus === 'error') return 'bg-red-500';
  return 'bg-zinc-500';
}

function getAvatarLabel(runState: 'running' | 'stopped', chatStatus: ChatStatus): string {
  if (runState === 'running') return 'STATUS RODANDO';
  if (chatStatus === 'not-found' || chatStatus === 'error') return 'STATUS ERRO';
  return 'STATUS PARADO';
}
```

### Badge getDotColor Update (background/index.ts)
```typescript
// Before: running → yellow (#facc15), active → green, else → red
// After per CONTEXT.md:
function getDotColor(status: string, running: boolean): string | null {
  if (running) return '#5cbcae';       // secondary — was #facc15
  if (status === 'active') return '#9ca3af';  // gray (parado com chat)
  return '#ef4444';                    // error / not-found
}
```

### Section Header Pattern
```typescript
// Reusable pattern — uppercase, 10px, gray-400
<p class="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
  PAINEL DE CONTROLE
</p>
```

### Dark Theme Popup Wrapper (App.tsx)
```typescript
// Outer div becomes dark background
<div class="min-w-[380px] bg-zinc-900 text-gray-100 font-sans text-sm">
```

### Collapsible List Row with Status Dot
```typescript
// In MensagensView — dot shows when list has messages
<div class="flex items-center gap-2 px-3 py-2 cursor-pointer select-none bg-zinc-800 hover:bg-zinc-700">
  <span class="text-gray-500 text-xs">{expanded ? '▼' : '▶'}</span>
  <span class="flex-1 text-sm font-medium truncate">{list.name}</span>
  {list.messages.length > 0 && (
    <span class="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
  )}
</div>
```

---

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| Native `<select>` for Modo | Custom signal-driven dropdown | Exact visual match to mockup; consistent dark styling |
| Native `<input type=number>` | StepperInput [−][value][+] | Removes browser-default spin arrows; matches mockup |
| Yellow badge (#facc15) for running | `#5cbcae` secondary for running | Consistent with popup color system |
| "Listas" tab label | "Mensagens" tab label | Rename reflects content purpose |
| Export/Import in AdminView | Export/Import in MensagensView | Logical grouping with the data it affects |
| ConfigView as separate embedded component | Merged inline into ControlView | Simpler component tree; avoids prop-drilling for stepper/dropdown |

**Deprecated/outdated:**
- `ConfigView.tsx`: absorbed into ControlView rewrite — delete file
- `ListsView.tsx`: renamed to `MensagensView.tsx`
- `<select>` for mode selection: replaced by `ModeDropdown` component
- `getDotColor` yellow `#facc15`: replaced by `#5cbcae` for running

---

## Open Questions

1. **AdminView: what app info to display?**
   - What we know: UI-SPEC says "versao, descricao" in Admin tab
   - What's unclear: Where does version come from — hardcoded string or `chrome.runtime.getManifest().version`?
   - Recommendation: Use `chrome.runtime.getManifest().version` — dynamic, never goes stale.

2. **Confirmation dialog for Reset**
   - What we know: UI-SPEC says "destructive button with confirmation"
   - What's unclear: Browser `confirm()` dialog or inline confirmation UI?
   - Recommendation: Use browser `confirm()` — simplest, no new component needed for this phase.

3. **MensagensView: "NAO SALVO" badge placement**
   - What we know: Badge appears in section header row when `isDirty.value` is true
   - What's unclear: Should it be in the MensagensView section header or in the global tab nav (current location in App.tsx)?
   - Recommendation: Move it to MensagensView's own header row as specified in CONTEXT.md, and remove from the nav bar (or keep both — clarify with planner).

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map

This phase is a UI-only visual refactor. All business logic (state.ts, background/index.ts badge color change) is covered by existing tests. The `getDotColor` change in background/index.ts IS exercised by `src/background/index.test.ts` — that test file must be updated to expect the new colors.

| Behavior | Test Type | Automated Command | File Exists? |
|----------|-----------|-------------------|-------------|
| getDotColor returns #5cbcae for running | unit | `npx vitest run src/background/index.test.ts` | ✅ (update assertions) |
| getDotColor returns gray for active+stopped | unit | `npx vitest run src/background/index.test.ts` | ✅ (update assertions) |
| Popup component rendering | manual-only | open popup in Chrome | — no JSDOM Preact tests in project |

### Sampling Rate
- **Per task commit:** `npx vitest run`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] Update color assertions in `src/background/index.test.ts` for new getDotColor values (#5cbcae / gray / #ef4444)

*(All other phase work is pure JSX/CSS — no test infrastructure needed)*

---

## Sources

### Primary (HIGH confidence)
- Codebase direct read — `src/popup/App.tsx`, `ControlView.tsx`, `ListsView.tsx`, `AdminView.tsx`, `ConfigView.tsx`, `state.ts`, `background/index.ts`, `styles/index.css`, `components/MessageRow.tsx`
- `07-CONTEXT.md` — full design decisions, locked choices
- `07-UI-SPEC.md` — spacing, typography, color, layout, interaction contracts, copywriting

### Secondary (MEDIUM confidence)
- Preact signals pattern (openPopover in ConfigView.tsx) — verified by codebase read
- Tailwind v4 `@theme` token usage — verified by index.css read

### Tertiary (LOW confidence)
- None

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already installed, verified by codebase read
- Architecture: HIGH — component structure derived from existing code + UI-SPEC
- Pitfalls: HIGH — derived from direct code inspection of files to be modified
- Badge color change: HIGH — logic in background/index.ts is clear and directly readable

**Research date:** 2026-03-18
**Valid until:** 2026-04-18 (stable stack, no external dependencies to track)
