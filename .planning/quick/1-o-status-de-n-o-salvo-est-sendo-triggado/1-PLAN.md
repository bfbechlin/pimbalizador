---
phase: quick-1
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/shared/types.ts
  - src/popup/state.ts
  - src/popup/state.test.ts
  - src/popup/views/ConfigView.tsx
  - src/popup/views/ListsView.tsx
  - src/popup/views/ControlView.tsx
  - src/popup/components/ListSelector.tsx
  - src/background/index.ts
  - src/shared/storage.test.ts
  - src/content/loop.test.ts
autonomous: true
requirements: [QUICK-1]

must_haves:
  truths:
    - "isDirty só fica true quando config ou lists mudam de valor (deep change)"
    - "Abrir popover, expandir dropdown sem confirmar não dispara isDirty"
    - "Velocidade, Variação e Modo aparecem em linha única; lista como chips abaixo"
    - "Chips mostram todas as listas; clique toggle seleciona/deseleciona; X remove"
    - "Múltiplas listas podem ser selecionadas simultaneamente via chips"
  artifacts:
    - path: src/shared/types.ts
      provides: "SendConfig com activeListIds: string[]"
    - path: src/popup/state.ts
      provides: "scheduleSave com deep comparison; activeList computed atualizado"
    - path: src/popup/views/ConfigView.tsx
      provides: "linha única Velocidade/Variação/Modo + chips de lista"
  key_links:
    - from: src/popup/views/ConfigView.tsx
      to: src/popup/state.ts
      via: "setConfig({ activeListIds }) ao clicar em chip"
    - from: src/background/index.ts
      to: config.activeListIds
      via: "lists.find usando activeListIds[0] para keyboard shortcut"
---

<objective>
Três correções coordenadas na popup: (1) isDirty só dispara em mudança real de valor, (2) Velocidade/Variação/Modo em linha única, (3) seletor de lista substituído por chips com múltipla seleção.

Purpose: Eliminar falso "não salvo", melhorar densidade do layout de config, e permitir selecionar múltiplas listas ativas.
Output: types.ts, state.ts, ConfigView.tsx, ListSelector.tsx, ListsView.tsx, ControlView.tsx, background/index.ts atualizados + testes passando.
</objective>

<execution_context>
@/Users/bfbechlin/.claude/get-shit-done/workflows/execute-plan.md
@/Users/bfbechlin/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
</context>

<tasks>

<task type="auto">
  <name>Task 1: Mudar activeListId → activeListIds em types, state e background</name>
  <files>
    src/shared/types.ts,
    src/popup/state.ts,
    src/background/index.ts,
    src/popup/views/ListsView.tsx,
    src/popup/components/ListSelector.tsx,
    src/popup/views/ControlView.tsx,
    src/popup/state.test.ts,
    src/shared/storage.test.ts,
    src/content/loop.test.ts
  </files>
  <action>
**src/shared/types.ts**: Substituir `activeListId: string` por `activeListIds: string[]` em `SendConfig`.

**src/popup/state.ts**:
- Valor padrão: `activeListIds: []`
- `activeList` computed: retorna primeira lista cujo id esteja em `activeListIds`, ou null
  ```ts
  export const activeList = computed(() =>
    lists.value.find((l) => config.value.activeListIds.includes(l.id)) ?? null
  );
  ```
- `deleteList`: remover id deletado de `activeListIds` (filter), não substituir por próximo
  ```ts
  config.value = { ...config.value, activeListIds: config.value.activeListIds.filter(id => id !== id_deletado) };
  ```
- **Fix isDirty**: Adicionar snapshot das últimas versões salvas e comparar antes de marcar dirty. Adicionar duas variáveis no módulo:
  ```ts
  let savedListsJson = '[]';
  let savedConfigJson = JSON.stringify(config.value);
  ```
  Em `scheduleSave`, antes de `isDirty.value = true`, comparar:
  ```ts
  const listsJson = JSON.stringify(lists.value);
  const configJson = JSON.stringify(config.value);
  if (listsJson === savedListsJson && configJson === savedConfigJson) return;
  isDirty.value = true;
  ```
  No callback do `setTimeout`, após salvar, atualizar os snapshots:
  ```ts
  savedListsJson = JSON.stringify(lists.value);
  savedConfigJson = JSON.stringify(config.value);
  ```
  No `loadFromStorage`, após carregar, inicializar snapshots com os valores carregados antes de `loaded = true`:
  ```ts
  savedListsJson = JSON.stringify(lists.value);
  savedConfigJson = JSON.stringify(config.value);
  loaded = true;
  ```

**src/background/index.ts**: `config.activeListId` → `config.activeListIds[0]` para manter comportamento do atalho de teclado.

**src/popup/views/ListsView.tsx**: Substituir `config.value.activeListId` por `config.value.activeListIds.includes(list.id)` para `isActive`, e `setConfig({ activeListIds: [...] })` ao clicar no header (toggle: adicionar se ausente, remover se presente). O campo `expandedId` fica independente da lista ativa — clicar expande/colapsa sem necessariamente alternar seleção. Separar as duas ações: clique no checkbox/indicador alterna seleção, clique no header toggle expande. Simplificação aceitável: clicar no header faz toggle de seleção e toggle de expansão simultaneamente (comportamento atual).

**src/popup/components/ListSelector.tsx**: Este componente existia para selecionar lista ativa via tabs — com os chips em ConfigView ele ficará obsoleto. Manter o arquivo mas exportar `null` (ou deixar vazio) para não quebrar imports, OU remover e atualizar qualquer import. Verificar se é importado em algum lugar além de ListsView e ConfigView — se não for, pode ser removido.

**Testes** (src/popup/state.test.ts, src/shared/storage.test.ts, src/content/loop.test.ts):
- Substituir todas as ocorrências de `activeListId: 'xxx'` por `activeListIds: ['xxx']`
- Atualizar testes de `deleteList` para verificar que id é removido de `activeListIds` (não substituído)
- Adicionar testes de isDirty se não existirem: um que confirma que escrever o mesmo valor não dispara dirty, e um que confirma que mudar valor dispara dirty
  ```ts
  it('isDirty permanece false quando config não muda', () => {
    const original = JSON.stringify(config.value);
    config.value = JSON.parse(original); // mesmos valores, objeto novo
    expect(isDirty.value).toBe(false);
  });
  it('isDirty fica true quando config muda', () => {
    setConfig({ msgsPerMin: config.value.msgsPerMin + 1 });
    expect(isDirty.value).toBe(true);
  });
  ```
  Nota: os testes de isDirty dependem de `loaded = true`, que requer `loadFromStorage()` ter sido chamado — incluir setup adequado ou usar a lógica de snapshot diretamente.
  </action>
  <verify>
    <automated>cd /Users/bfbechlin/Projects/pimbalizador && npx tsc --noEmit && npx vitest run 2>&1 | tail -20</automated>
  </verify>
  <done>TypeScript compila sem erros, todos os testes passam, nenhuma ocorrência de activeListId (singular) permanece no código (exceto comentários históricos)</done>
</task>

<task type="auto">
  <name>Task 2: Layout linha única + chips de lista em ConfigView</name>
  <files>src/popup/views/ConfigView.tsx</files>
  <action>
Substituir os dois blocos `grid grid-cols-2` por um único `flex flex-wrap gap-2 items-end` com widths proporcionais, e adicionar seção de chips abaixo.

**Linha única Velocidade/Variação/Modo**:
```tsx
<div class="flex gap-2 items-end">
  <div class="flex-1 min-w-0">
    <label class="text-xs text-gray-500">Velocidade<InfoBtn id="velocidade" /></label>
    <input type="number" min="1" value={cfg.msgsPerMin} ... class="w-full border rounded px-2 py-1 text-sm ..." />
  </div>
  <div class="flex-1 min-w-0">
    <label class="text-xs text-gray-500">Variação %<InfoBtn id="variacao" /></label>
    <input type="number" min="0" max="100" value={cfg.variancePct} ... class="w-full border rounded px-2 py-1 text-sm ..." />
  </div>
  <div class="flex-none">
    <label class="text-xs text-gray-500">Modo<InfoBtn id="modo" /></label>
    <select value={cfg.mode} ... class="border rounded px-2 py-1 text-sm ...">
      ...
    </select>
  </div>
</div>
```
Velocidade e Variação dividem o espaço igualmente (`flex-1`). Modo usa `flex-none` (ocupa só o necessário para o texto mais longo "Sequencial").

**Chips de lista** (substitui o `<select>` de Lista):
```tsx
<div>
  <label class="text-xs text-gray-500">Lista<InfoBtn id="lista" /></label>
  <div class="flex flex-wrap gap-1 mt-1">
    {allLists.map((l) => {
      const selected = cfg.activeListIds.includes(l.id);
      return (
        <span
          key={l.id}
          class={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs cursor-pointer select-none border ${
            selected
              ? 'bg-blue-100 border-blue-400 text-blue-800'
              : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200'
          } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
          onClick={() => {
            if (disabled) return;
            const ids = selected
              ? cfg.activeListIds.filter((id) => id !== l.id)
              : [...cfg.activeListIds, l.id];
            setConfig({ activeListIds: ids });
          }}
        >
          {l.name}
          {selected && (
            <button
              class="ml-0.5 text-blue-500 hover:text-blue-800 leading-none"
              onClick={(e) => {
                e.stopPropagation();
                if (disabled) return;
                setConfig({ activeListIds: cfg.activeListIds.filter((id) => id !== l.id) });
              }}
              type="button"
            >×</button>
          )}
        </span>
      );
    })}
    {allLists.length === 0 && (
      <span class="text-xs text-gray-400">Nenhuma lista criada</span>
    )}
  </div>
</div>
```

Remover o bloco `grid grid-cols-2` que continha o `<select>` de Lista — agora substituído pelos chips acima. Manter a seção de pesos por mensagem (`cfg.mode === 'weighted'`) inalterada.
  </action>
  <verify>
    <automated>cd /Users/bfbechlin/Projects/pimbalizador && npx tsc --noEmit 2>&1</automated>
  </verify>
  <done>ConfigView compila; Velocidade, Variação e Modo em uma linha; chips de lista aparecem abaixo com toggle de seleção e botão X funcional</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <what-built>
    (1) isDirty não dispara ao abrir popovers ou expandir listas; dispara somente ao mudar valores.
    (2) Velocidade, Variação e Modo em linha única proporcional.
    (3) Chips de lista com múltipla seleção e remoção via X.
  </what-built>
  <how-to-verify>
    1. Abrir extensão no popup (npm run build + carregar extensão no Chrome ou abrir popup/index.html)
    2. Verificar: status "Salvo" não muda ao clicar em ⓘ ou expandir/colapsar listas
    3. Verificar: mudar Velocidade de 2 para 3 → status muda para "Não salvo" → volta para "Salvo" após 2s
    4. Verificar: Velocidade, Variação e Modo aparecem em uma única linha
    5. Verificar: chips de lista aparecem abaixo; clicar chip seleciona (azul); clicar de novo deseleciona; X remove seleção
    6. Verificar: múltiplas listas podem estar selecionadas ao mesmo tempo
    7. Rodar: cd /Users/bfbechlin/Projects/pimbalizador && npx vitest run — todos os testes passam
  </how-to-verify>
  <resume-signal>Confirme "aprovado" ou descreva problemas encontrados</resume-signal>
</task>

</tasks>

<verification>
cd /Users/bfbechlin/Projects/pimbalizador && npx tsc --noEmit && npx vitest run
</verification>

<success_criteria>
- TypeScript compila sem erros
- Todos os testes passam
- isDirty false após interações UI sem mudança de valor
- isDirty true após mudança real de valor
- Linha única Velocidade/Variação/Modo visível no popup
- Chips funcionando com múltipla seleção
</success_criteria>

<output>
Após conclusão, criar `.planning/quick/1-o-status-de-n-o-salvo-est-sendo-triggado/1-SUMMARY.md`
</output>
