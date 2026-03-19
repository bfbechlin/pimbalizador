import { signal } from '@preact/signals';
import { useRef, useEffect } from 'preact/hooks';
import type { SendConfig } from '../../shared/types';

interface ModeDropdownProps {
  value: SendConfig['mode'];
  onChange: (v: SendConfig['mode']) => void;
  disabled?: boolean;
}

const OPTIONS = [
  { value: 'random' as const, icon: '🔀', label: 'Aleatório' },
  { value: 'sequential' as const, icon: '↕', label: 'Sequencial' },
  { value: 'weighted' as const, icon: '⚖', label: 'Ponderado' },
];

const open = signal(false);

export function ModeDropdown({ value, onChange, disabled }: ModeDropdownProps) {
  const ref = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];

  useEffect(() => {
    if (!open.value) return;
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        open.value = false;
      }
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [open.value]);

  return (
    <div ref={ref} class="relative">
      <div
        onClick={() => { if (!disabled) open.value = !open.value; }}
        class={`flex items-center gap-1.5 bg-gray-100 rounded px-2 py-1 text-sm cursor-pointer select-none text-gray-700 hover:bg-gray-200 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <span>{current.icon}</span>
        <span>{current.label}</span>
      </div>
      {open.value && (
        <ul class="absolute z-20 top-full right-0 mt-1 w-full bg-white border border-gray-200 rounded shadow-lg overflow-hidden">
          {OPTIONS.map((opt) => (
            <li
              key={opt.value}
              onClick={() => { onChange(opt.value); open.value = false; }}
              class="flex items-center gap-1.5 px-2 py-1.5 text-sm text-gray-700 cursor-pointer hover:bg-gray-100 select-none"
            >
              <span>{opt.icon}</span>
              <span>{opt.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
