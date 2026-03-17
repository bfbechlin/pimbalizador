import { useRef, useState } from 'preact/hooks';
import { lists, config, activeList, addMessage, exportList, importList } from '../state';
import { ListSelector } from '../components/ListSelector';
import { MessageRow } from '../components/MessageRow';

export function ListsView() {
  const [newText, setNewText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selected = activeList.value;
  const allLists = lists.value;

  function handleAdd() {
    const text = newText.trim();
    if (!text || !selected) return;
    addMessage(selected.id, text);
    setNewText('');
  }

  function handleExport() {
    if (!selected) return;
    const json = exportList(selected);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  function handleFileChange(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result;
      if (typeof content === 'string') importList(content);
    };
    reader.readAsText(file);
    (e.target as HTMLInputElement).value = '';
  }

  return (
    <div class="flex flex-col gap-2 p-3">
      <ListSelector />

      {allLists.length === 0 ? (
        <p class="text-sm text-gray-500">No lists. Create one above.</p>
      ) : selected ? (
        <>
          <div class="flex flex-col gap-1 max-h-48 overflow-y-auto">
            {selected.messages.map((item, idx) => (
              <MessageRow
                key={item.id}
                listId={selected.id}
                item={item}
                isFirst={idx === 0}
                isLast={idx === selected.messages.length - 1}
              />
            ))}
          </div>

          <div class="flex gap-1">
            <input
              class="flex-1 border rounded px-1 py-0.5 text-sm"
              placeholder="New message..."
              value={newText}
              onInput={(e) => setNewText((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            />
            <button
              class="px-2 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
              onClick={handleAdd}
            >
              Add
            </button>
          </div>

          <div class="flex gap-1">
            <button
              class="px-2 py-1 text-sm border rounded hover:bg-gray-50"
              onClick={handleExport}
            >
              Export JSON
            </button>
            <button
              class="px-2 py-1 text-sm border rounded hover:bg-gray-50"
              onClick={handleImportClick}
            >
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              class="hidden"
              onChange={handleFileChange}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
