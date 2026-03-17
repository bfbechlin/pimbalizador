import { lists, config, setConfig, createList, renameList, deleteList } from '../state';

export function ListSelector() {
  const allLists = lists.value;
  const activeId = config.value.activeListId;

  function handleNew() {
    const name = window.prompt('List name:');
    if (name?.trim()) createList(name.trim());
  }

  function handleRename(id: string, currentName: string) {
    const name = window.prompt('New name:', currentName);
    if (name?.trim() && name.trim() !== currentName) renameList(id, name.trim());
  }

  function handleDelete(id: string) {
    if (allLists.length <= 1) return;
    deleteList(id);
  }

  return (
    <div class="flex flex-wrap gap-1 items-center">
      {allLists.map((list) => (
        <div key={list.id} class="flex items-center">
          <button
            class={`px-2 py-1 text-sm rounded-t border-b-2 ${
              list.id === activeId ? 'border-blue-500 font-medium' : 'border-transparent'
            }`}
            onClick={() => setConfig({ activeListId: list.id })}
            onDblClick={() => handleRename(list.id, list.name)}
          >
            {list.name}
          </button>
          {allLists.length > 1 && (
            <button
              class="ml-0.5 text-xs text-gray-400 hover:text-red-500"
              onClick={() => handleDelete(list.id)}
              title="Delete list"
            >
              ×
            </button>
          )}
        </div>
      ))}
      <button
        class="px-2 py-1 text-sm text-blue-600 hover:underline"
        onClick={handleNew}
      >
        + New list
      </button>
    </div>
  );
}
