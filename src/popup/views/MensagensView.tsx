import { signal } from '@preact/signals';
import { useRef, useState } from 'preact/hooks';
import { lists, isDirty, createList, renameList, deleteList, addMessage } from '../state';
import { MessageRow } from '../components/MessageRow';

const expandedId = signal<string | null>(null);
const newListName = signal('');
const renamingId = signal<string | null>(null);
const renameValue = signal('');

export function MensagensView() {
  const allLists = lists.value;
  const fileInput = useRef<HTMLInputElement>(null);

  function submitNew() {
    const name = newListName.value.trim();
    if (!name) return;
    const duplicate = allLists.some((l) => l.name.toLowerCase() === name.toLowerCase());
    if (duplicate) return;
    createList(name);
    newListName.value = '';
  }

  function startRename(id: string, currentName: string) {
    renamingId.value = id;
    renameValue.value = currentName;
  }

  function submitRename(id: string, currentName: string) {
    const name = renameValue.value.trim();
    if (name && name !== currentName) renameList(id, name);
    renamingId.value = null;
  }

  function handleExport() {
    const data = lists.value.map(({ name, messages }) => ({
      name,
      messages: messages.map(({ text, weight }) => ({ text, weight })),
    }));
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pimbalizador-listas.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target?.result as string);
        if (!Array.isArray(imported)) return;
        const existingNames = new Set(lists.value.map((l) => l.name));
        lists.value = [
          ...lists.value,
          ...imported.map((l: { name: string; messages: { text: string; weight?: number }[] }) => {
            let name = l.name ?? 'Sem nome';
            if (existingNames.has(name)) name = `${name} - imported`;
            existingNames.add(name);
            return {
              id: crypto.randomUUID(),
              name,
              messages: (l.messages ?? []).map((m) => ({
                id: crypto.randomUUID(),
                text: m.text,
                weight: m.weight ?? 1,
              })),
            };
          }),
        ];
      } catch {}
    };
    reader.readAsText(file);
    (e.target as HTMLInputElement).value = '';
  }

  return (
    <div class="flex flex-col">
      <div class="flex items-center justify-between px-4 pt-4 pb-2">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">GERENCIADOR DE MENSAGENS</p>
        {isDirty.value && <span class="text-[10px] font-semibold text-tertiary">• NÃO SALVO</span>}
      </div>

      <div class="flex flex-col gap-1 px-2">
        {allLists.length === 0 && (
          <p class="text-xs text-gray-400 px-4 py-3">Nenhuma lista criada. Crie uma lista abaixo.</p>
        )}
        {allLists.map((list) => {
          const expanded = expandedId.value === list.id;
          return (
            <div key={list.id}>
              <div
                class="flex items-center gap-2 px-3 py-2 cursor-pointer select-none bg-gray-100 hover:bg-gray-200 rounded"
                onClick={() => { expandedId.value = expanded ? null : list.id; }}
              >
                <span class="text-gray-400 text-xs">{expanded ? '▼' : '▶'}</span>
                {renamingId.value === list.id ? (
                  <input
                    class="flex-1 bg-white border border-secondary rounded px-2 text-sm text-gray-900 outline-none"
                    value={renameValue.value}
                    onInput={(e) => (renameValue.value = (e.target as HTMLInputElement).value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename(list.id, list.name);
                      if (e.key === 'Escape') renamingId.value = null;
                    }}
                    onBlur={() => submitRename(list.id, list.name)}
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                  />
                ) : (
                  <span
                    class="flex-1 text-sm font-medium truncate text-gray-800"
                    onDblClick={(e) => { e.stopPropagation(); startRename(list.id, list.name); }}
                  >
                    {list.name}
                  </span>
                )}
                {list.messages.length > 0 && (
                  <span class="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                )}
                {allLists.length > 1 && (
                  <button
                    class="text-gray-400 hover:text-red-500 text-sm leading-none"
                    onClick={(e) => { e.stopPropagation(); deleteList(list.id); }}
                  >×</button>
                )}
              </div>
              {expanded && (
                <div class="px-2 pb-2 flex flex-col gap-1 bg-gray-50 rounded-b border border-t-0 border-gray-200">
                  <div class="flex flex-col gap-1 max-h-40 overflow-y-auto">
                    {list.messages.length === 0 && (
                      <p class="text-xs text-gray-400 py-2">Nenhuma mensagem nesta lista.</p>
                    )}
                    {list.messages.map((item, idx) => (
                      <MessageRow
                        key={item.id}
                        listId={list.id}
                        item={item}
                        isFirst={idx === 0}
                        isLast={idx === list.messages.length - 1}
                      />
                    ))}
                  </div>
                  <AddMessageRow listId={list.id} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div class="px-4 pt-3 pb-2">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-2">CRIAR NOVA LISTA</p>
        <div class="flex gap-2">
          <input
            class="flex-1 bg-white border border-gray-300 rounded px-2 py-1.5 text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-secondary"
            placeholder="Nome da lista..."
            value={newListName.value}
            onInput={(e) => (newListName.value = (e.target as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNew();
              if (e.key === 'Escape') { newListName.value = ''; }
            }}
          />
          <button
            class="px-3 py-1.5 text-sm bg-secondary text-white rounded hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed"
            onClick={submitNew}
            disabled={!newListName.value.trim()}
          >Criar Lista</button>
        </div>
      </div>

      <div class="flex gap-2 px-4 pb-4">
        <button
          class="flex-1 px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded hover:bg-gray-200 border border-gray-200"
          onClick={handleExport}
        >Exportar JSON</button>
        <button
          class="flex-1 px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded hover:bg-gray-200 border border-gray-200"
          onClick={() => fileInput.current?.click()}
        >Importar JSON</button>
        <input ref={fileInput} type="file" accept=".json" class="hidden" onChange={handleImport} />
      </div>
    </div>
  );
}

function AddMessageRow({ listId }: { listId: string }) {
  const [text, setText] = useState('');

  function handleAdd() {
    const t = text.trim();
    if (!t) return;
    addMessage(listId, t);
    setText('');
  }

  return (
    <div class="flex gap-2 mt-1">
      <input
        class="flex-1 bg-white border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-secondary"
        placeholder="Nova mensagem..."
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
      />
      <button
        class="px-3 py-1 text-sm bg-secondary text-white rounded hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed"
        onClick={handleAdd}
        disabled={!text.trim()}
      >
        Adicionar
      </button>
    </div>
  );
}
