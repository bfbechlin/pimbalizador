import { useState } from 'preact/hooks';
import type { MessageItem } from '../../shared/types';
import { editMessage, removeMessage, moveMessage } from '../state';

interface Props {
  listId: string;
  item: MessageItem;
  isFirst: boolean;
  isLast: boolean;
}

export function MessageRow({ listId, item, isFirst, isLast }: Props) {
  const [text, setText] = useState(item.text);

  function handleBlur() {
    if (text !== item.text) {
      editMessage(listId, item.id, { text });
    }
  }

  return (
    <div class="flex items-center gap-2 px-1 py-0.5">
      <span class="text-gray-600 cursor-default select-none">≡</span>
      <input
        class="flex-1 bg-transparent border-0 border-b border-zinc-700 text-sm text-gray-200 px-1 py-0.5 outline-none focus:border-secondary"
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
        onBlur={handleBlur}
      />
      <button
        class="text-gray-500 hover:text-gray-300 text-xs disabled:opacity-30"
        aria-label="Mover para cima"
        disabled={isFirst}
        onClick={() => !isFirst && moveMessage(listId, item.id, 'up')}
      >↑</button>
      <button
        class="text-gray-500 hover:text-gray-300 text-xs disabled:opacity-30"
        aria-label="Mover para baixo"
        disabled={isLast}
        onClick={() => !isLast && moveMessage(listId, item.id, 'down')}
      >↓</button>
      <button
        class="text-gray-500 hover:text-red-400 text-sm"
        aria-label="Remover mensagem"
        onClick={() => removeMessage(listId, item.id)}
      >🗑</button>
    </div>
  );
}
