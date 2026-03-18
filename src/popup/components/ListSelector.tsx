import { signal } from '@preact/signals';
import { lists, config, setConfig, createList, renameList, deleteList } from '../state';

const newListName = signal('');
const showNewInput = signal(false);
const renamingId = signal<string | null>(null);
const renameValue = signal('');

export function ListSelector() {
  const allLists = lists.value;
  const activeIds = config.value.activeListIds;

  function submitNew() {
    const name = newListName.value.trim();
    if (name) createList(name);
    newListName.value = '';
    showNewInput.value = false;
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
    <div class="flex flex-wrap gap-1 items-center">
      {allLists.map((list) => (
        <div key={list.id} class="flex items-center">
          {renamingId.value === list.id ? (
            <input
              class="px-2 py-1 text-sm border border-secondary rounded w-24 outline-none"
              value={renameValue.value}
              onInput={(e) => (renameValue.value = (e.target as HTMLInputElement).value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitRename(list.id, list.name);
                if (e.key === 'Escape') renamingId.value = null;
              }}
              onBlur={() => submitRename(list.id, list.name)}
              autoFocus
            />
          ) : (
            <button
              class={`px-2 py-1 text-sm rounded-t border-b-2 ${
                activeIds.includes(list.id) ? 'border-secondary font-medium' : 'border-transparent'
              }`}
              onClick={() => setConfig({ activeListIds: activeIds.includes(list.id) ? activeIds.filter((id) => id !== list.id) : [...activeIds, list.id] })}
              onDblClick={() => startRename(list.id, list.name)}
            >
              {list.name}
            </button>
          )}
          {allLists.length > 1 && (
            <button
              class="ml-0.5 text-xs text-gray-400 hover:text-red-500"
              onClick={() => deleteList(list.id)}
              title="Excluir lista"
            >
              ×
            </button>
          )}
        </div>
      ))}

      {showNewInput.value ? (
        <div class="flex items-center gap-1">
          <input
            class="px-2 py-1 text-sm border border-secondary rounded w-24 outline-none"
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
          class="px-2 py-1 text-sm text-secondary hover:underline"
          onClick={() => (showNewInput.value = true)}
        >
          + Nova lista
        </button>
      )}
    </div>
  );
}
