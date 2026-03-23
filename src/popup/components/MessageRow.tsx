import { useState, useRef, useEffect } from 'preact/hooks';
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
  const ref = useRef<HTMLTextAreaElement>(null);
  function autoResize() {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }

  useEffect(() => {
    autoResize();
  }, [text]);

  function handleBlur() {
    if (text !== item.text) {
      editMessage(listId, item.id, { text });
    }
  }

  return (
    <div class="flex items-start gap-2 px-1 py-0.5">
      <span class="text-gray-300 cursor-default select-none mt-1">≡</span>
      <div class="flex flex-col flex-1 min-w-0">
        <textarea
          ref={ref}
          class="w-full bg-transparent border border-gray-300 rounded text-sm text-gray-800 px-1 py-0.5 outline-none focus:border-secondary resize-none overflow-hidden"
          value={text}
          rows={1}
          onInput={(e) => {
            setText((e.target as HTMLTextAreaElement).value);
            autoResize();
          }}
          onBlur={handleBlur}
        />
      </div>
      <button
        class="text-gray-400 hover:text-gray-700 text-xs disabled:opacity-30 mt-1"
        aria-label="Mover para cima"
        disabled={isFirst}
        onClick={() => !isFirst && moveMessage(listId, item.id, 'up')}
      >
        ↑
      </button>
      <button
        class="text-gray-400 hover:text-gray-700 text-xs disabled:opacity-30 mt-1"
        aria-label="Mover para baixo"
        disabled={isLast}
        onClick={() => !isLast && moveMessage(listId, item.id, 'down')}
      >
        ↓
      </button>
      <button
        class="text-gray-400 hover:text-red-500 text-xs mt-1"
        aria-label="Remover mensagem"
        onClick={() => removeMessage(listId, item.id)}
      >
        ×
      </button>
    </div>
  );
}
