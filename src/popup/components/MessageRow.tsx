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
    <div class="flex gap-1 items-center">
      <input
        class="flex-1 border rounded px-1 py-0.5 text-sm"
        value={text}
        onInput={(e) => setText((e.target as HTMLInputElement).value)}
        onBlur={handleBlur}
      />
      <button
        class={`px-1 ${isFirst ? 'opacity-40 cursor-not-allowed' : ''}`}
        onClick={() => !isFirst && moveMessage(listId, item.id, 'up')}
        disabled={isFirst}
        title="Mover para cima"
      >
        ▲
      </button>
      <button
        class={`px-1 ${isLast ? 'opacity-40 cursor-not-allowed' : ''}`}
        onClick={() => !isLast && moveMessage(listId, item.id, 'down')}
        disabled={isLast}
        title="Mover para baixo"
      >
        ▼
      </button>
      <button
        class="px-1 text-red-500"
        onClick={() => removeMessage(listId, item.id)}
        title="Excluir"
      >
        ×
      </button>
    </div>
  );
}
