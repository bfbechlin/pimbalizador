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
      <span class="text-gray-300 cursor-default select-none">≡</span>
      <input
        class="flex-1 bg-transparent border-0 border-b border-gray-300 text-sm text-gray-800 px-1 py-0.5 outline-none focus:border-secondary"
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
        onBlur={handleBlur}
      />
      <button
        class="text-gray-400 hover:text-gray-700 text-xs disabled:opacity-30"
        aria-label="Mover para cima"
        disabled={isFirst}
        onClick={() => !isFirst && moveMessage(listId, item.id, 'up')}
      >↑</button>
      <button
        class="text-gray-400 hover:text-gray-700 text-xs disabled:opacity-30"
        aria-label="Mover para baixo"
        disabled={isLast}
        onClick={() => !isLast && moveMessage(listId, item.id, 'down')}
      >↓</button>
      <button
        class="text-gray-400 hover:text-red-500 text-xs"
        aria-label="Remover mensagem"
        onClick={() => removeMessage(listId, item.id)}
      >×</button>
    </div>
  );
}
