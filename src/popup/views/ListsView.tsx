import { useState } from 'preact/hooks';
import { lists, activeList, addMessage } from '../state';
import { ListSelector } from '../components/ListSelector';
import { MessageRow } from '../components/MessageRow';

export function ListsView() {
  const [newText, setNewText] = useState('');
  const selected = activeList.value;
  const allLists = lists.value;

  function handleAdd() {
    const text = newText.trim();
    if (!text || !selected) return;
    addMessage(selected.id, text);
    setNewText('');
  }

  return (
    <div class="flex flex-col gap-2 p-3">
      <ListSelector />

      {allLists.length === 0 ? (
        <p class="text-sm text-gray-500">Nenhuma lista. Crie uma acima.</p>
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
              placeholder="Nova mensagem..."
              value={newText}
              onInput={(e) => setNewText((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            />
            <button
              class="px-2 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
              onClick={handleAdd}
            >
              Adicionar
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
