import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { lists, config, setConfig, createList, renameList, deleteList, addMessage } from '../state';
import { MessageRow } from '../components/MessageRow';

const expandedId = signal<string | null>(null);
const showNewInput = signal(false);
const newListName = signal('');
const renamingId = signal<string | null>(null);
const renameValue = signal('');

export function ListsView() {
  const allLists = lists.value;
  const activeIds = config.value.activeListIds;

  useEffect(() => {
    if (!expandedId.value && activeIds.length > 0) expandedId.value = activeIds[0];
  }, []);

  function handleHeaderClick(id: string) {
    const ids = activeIds.includes(id)
      ? activeIds.filter((aid) => aid !== id)
      : [...activeIds, id];
    setConfig({ activeListIds: ids });
    expandedId.value = expandedId.value === id ? null : id;
  }

  function submitNew() {
    const name = newListName.value.trim();
    if (name) {
      createList(name);
      newListName.value = '';
      showNewInput.value = false;
    }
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

  return (
    <div class="flex flex-col p-2 gap-1">
      {allLists.map((list) => {
        const expanded = expandedId.value === list.id;
        const isActive = activeIds.includes(list.id);
        return (
          <div key={list.id} class="border rounded overflow-hidden">
            <div
              class={`flex items-center gap-1 px-2 py-1.5 cursor-pointer select-none ${isActive ? 'bg-highlight' : 'bg-gray-50 hover:bg-gray-100'}`}
              onClick={() => handleHeaderClick(list.id)}
            >
              <span class="text-gray-400 text-xs w-3">{expanded ? '▼' : '▶'}</span>
              {renamingId.value === list.id ? (
                <input
                  class="flex-1 text-sm border border-secondary rounded px-1 outline-none"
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
                  class="flex-1 text-sm font-medium truncate"
                  onDblClick={(e) => { e.stopPropagation(); startRename(list.id, list.name); }}
                >
                  {list.name}
                </span>
              )}
              {isActive && <span class="inline-block w-1.5 h-1.5 rounded-full bg-secondary" title="Lista ativa" />}
              {allLists.length > 1 && (
                <button
                  class="text-gray-300 hover:text-red-500 text-sm ml-1"
                  title="Excluir lista"
                  onClick={(e) => { e.stopPropagation(); deleteList(list.id); }}
                >×</button>
              )}
            </div>

            {expanded && (
              <div class="p-2 flex flex-col gap-1 border-t bg-white">
                <div class="flex flex-col gap-1 max-h-40 overflow-y-auto">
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

      {showNewInput.value ? (
        <div class="flex items-center gap-1 px-1">
          <input
            class="flex-1 text-sm border border-secondary rounded px-2 py-1 outline-none"
            placeholder="Nome da lista"
            value={newListName.value}
            onInput={(e) => (newListName.value = (e.target as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNew();
              if (e.key === 'Escape') { showNewInput.value = false; newListName.value = ''; }
            }}
            autoFocus
          />
          <button class="text-xs text-secondary hover:underline" onClick={submitNew}>Adicionar</button>
          <button class="text-xs text-gray-400 hover:text-gray-600" onClick={() => { showNewInput.value = false; newListName.value = ''; }}>✕</button>
        </div>
      ) : (
        <button
          class="text-sm text-secondary hover:underline px-1 py-0.5 text-left"
          onClick={() => (showNewInput.value = true)}
        >+ Nova lista</button>
      )}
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
    <div class="flex gap-1 mt-1">
      <input
        class="flex-1 border rounded px-1 py-0.5 text-sm"
        placeholder="Nova mensagem..."
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
      />
      <button class="px-2 py-1 text-sm bg-secondary text-white rounded hover:bg-secondary/90" onClick={handleAdd}>
        Adicionar
      </button>
    </div>
  );
}
