import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { lists, isDirty, createList, renameList, deleteList, addMessage } from '../state';
import { MessageRow } from '../components/MessageRow';

const expandedId = signal<string | null>(null);
const focusListId = signal<string | null>(null);
const newListName = signal('');
const renamingId = signal<string | null>(null);
const renameValue = signal('');

export function MensagensView() {
  const allLists = lists.value;
  const fileInput = useRef<HTMLInputElement>(null);

  const newNameDuplicate = allLists.some(
    (l) => l.name.toLowerCase() === newListName.value.trim().toLowerCase(),
  );
  const newNameEmpty = !newListName.value.trim();

  function submitNew() {
    if (newNameEmpty || newNameDuplicate) return;
    const id = crypto.randomUUID();
    createList(newListName.value.trim(), id);
    newListName.value = '';
    expandedId.value = id;
    focusListId.value = id;
  }

  function startRename(id: string, currentName: string) {
    renamingId.value = id;
    renameValue.value = currentName;
  }

  function cancelRename() {
    renamingId.value = null;
  }

  function submitRename(id: string, currentName: string) {
    const name = renameValue.value.trim();
    if (!name) {
      cancelRename();
      return;
    }
    const duplicate = allLists.some(
      (l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) return;
    if (name !== currentName) renameList(id, name);
    renamingId.value = null;
  }

  function handleExport() {
    const data = lists.value
      .filter((l) => l.messages.length > 0)
      .map(({ name, messages }) => ({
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
        <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
          GERENCIADOR DE MENSAGENS
        </p>
        {isDirty.value && <span class="text-[10px] font-semibold text-tertiary">• NÃO SALVO</span>}
      </div>

      <div class="flex flex-col gap-1 px-2">
        {allLists.length === 0 && (
          <p class="text-xs text-gray-400 px-4 py-3">
            Nenhuma lista criada. Crie uma lista abaixo.
          </p>
        )}
        {allLists.map((list) => {
          const expanded = expandedId.value === list.id;
          const isRenaming = renamingId.value === list.id;
          const renameVal = renameValue.value.trim();
          const renameDuplicate =
            isRenaming &&
            allLists.some(
              (l) => l.id !== list.id && l.name.toLowerCase() === renameVal.toLowerCase(),
            );
          const renameSaveDisabled = !renameVal || renameDuplicate;

          return (
            <div key={list.id}>
              <div
                class="flex items-center gap-1.5 px-3 py-2 cursor-pointer select-none bg-gray-100 hover:bg-gray-200 rounded"
                onClick={() => {
                  if (!isRenaming) expandedId.value = expanded ? null : list.id;
                }}
              >
                <span class="text-gray-400 text-xs flex-shrink-0">{expanded ? '▼' : '▶'}</span>
                {isRenaming ? (
                  <input
                    class={`flex-1 bg-white border rounded px-2 text-sm text-gray-900 outline-none ${renameDuplicate ? 'border-red-400' : 'border-secondary'}`}
                    value={renameValue.value}
                    onInput={(e) => (renameValue.value = (e.target as HTMLInputElement).value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename(list.id, list.name);
                      if (e.key === 'Escape') cancelRename();
                    }}
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                  />
                ) : (
                  <span class="flex-1 text-sm font-medium truncate text-gray-800">{list.name}</span>
                )}
                {!isRenaming && list.messages.length > 0 && (
                  <span class="w-1.5 h-1.5 rounded-full bg-green-500 inline-block flex-shrink-0" />
                )}
                {isRenaming ? (
                  <>
                    <button
                      class="text-secondary hover:text-secondary/80 text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
                      title={renameDuplicate ? 'Nome já existe' : 'Salvar'}
                      disabled={renameSaveDisabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        submitRename(list.id, list.name);
                      }}
                    >
                      ✓
                    </button>
                    <button
                      class="text-gray-400 hover:text-gray-700 text-sm leading-none flex-shrink-0"
                      title="Cancelar"
                      onClick={(e) => {
                        e.stopPropagation();
                        cancelRename();
                      }}
                    >
                      ×
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      class="text-gray-400 hover:text-gray-700 text-xs flex-shrink-0"
                      title="Renomear"
                      onClick={(e) => {
                        e.stopPropagation();
                        startRename(list.id, list.name);
                      }}
                    >
                      ✎
                    </button>
                    {allLists.length > 1 && (
                      <button
                        class="text-gray-400 hover:text-red-500 text-sm leading-none flex-shrink-0"
                        title="Excluir"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteList(list.id);
                        }}
                      >
                        ×
                      </button>
                    )}
                  </>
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
        <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
          CRIAR NOVA LISTA
        </p>
        <div class="flex gap-2">
          <input
            class="flex-1 bg-white border border-gray-300 rounded px-2 py-1.5 text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-secondary"
            placeholder="Nome da lista..."
            value={newListName.value}
            onInput={(e) => (newListName.value = (e.target as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNew();
              if (e.key === 'Escape') {
                newListName.value = '';
              }
            }}
          />
          <button
            class="px-3 py-1.5 text-sm bg-secondary text-white rounded hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed"
            onClick={submitNew}
            disabled={newNameEmpty || newNameDuplicate}
            title={newNameDuplicate ? 'Nome já existe' : undefined}
          >
            Criar Lista
          </button>
        </div>
      </div>

      <div class="flex gap-2 px-4 pb-4">
        <button
          class="flex-1 px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded hover:bg-gray-200 border border-gray-200"
          onClick={handleExport}
        >
          Exportar JSON
        </button>
        <button
          class="flex-1 px-3 py-1.5 text-sm bg-gray-100 text-gray-600 rounded hover:bg-gray-200 border border-gray-200"
          onClick={() => fileInput.current?.click()}
        >
          Importar JSON
        </button>
        <input ref={fileInput} type="file" accept=".json" class="hidden" onChange={handleImport} />
      </div>
    </div>
  );
}

const YOUTUBE_COMMENT_LIMIT = 200;

function AddMessageRow({ listId }: { listId: string }) {
  const [text, setText] = useState('');
  const overLimit = text.length > YOUTUBE_COMMENT_LIMIT;
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (focusListId.value === listId) {
      ref.current?.focus();
      focusListId.value = null;
    }
  }, [listId]);

  function handleAdd() {
    const t = text.trim();
    setText('');
    if (!t) return;
    addMessage(listId, t);
  }

  return (
    <div class="flex flex-col gap-1 mt-1">
      <textarea
        ref={ref}
        class="w-full bg-white border border-gray-300 rounded px-2 py-1 text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-secondary resize-none"
        placeholder="Nova mensagem..."
        rows={3}
        value={text}
        onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
      />
      <div class="flex items-center justify-between">
        <span class={`text-xs ${overLimit ? 'text-red-500' : 'text-gray-400'}`}>
          {text.length}/{YOUTUBE_COMMENT_LIMIT}
          {overLimit && ' — comentários do YouTube têm limite de 200 caracteres'}
        </span>
        <button
          class="px-3 py-1 text-sm bg-secondary text-white rounded hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed"
          onClick={handleAdd}
          disabled={!text.trim()}
        >
          Adicionar
        </button>
      </div>
    </div>
  );
}
