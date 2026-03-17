import { signal, effect } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { loadFromStorage, isDirty, isSaving } from './state';
import { ControlView } from './views/ControlView';
import { ListsView } from './views/ListsView';

const activeView = signal<'controle' | 'listas'>('controle');
const showSaved = signal(false);
let savedTimer: ReturnType<typeof setTimeout> | null = null;
let wasEverDirty = false;

effect(() => {
  if (isDirty.value) {
    wasEverDirty = true;
    showSaved.value = false;
    if (savedTimer) { clearTimeout(savedTimer); savedTimer = null; }
  } else if (!isSaving.value && wasEverDirty) {
    showSaved.value = true;
    if (savedTimer) clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { showSaved.value = false; }, 2000);
  }
});

function SaveStatus() {
  if (isSaving.value) return <span class="text-xs text-gray-400">Salvando...</span>;
  if (isDirty.value) {
    return (
      <span class="flex items-center gap-1 text-xs text-amber-600">
        <span class="inline-block w-1.5 h-1.5 rounded-full bg-amber-500" />
        Não salvo
      </span>
    );
  }
  if (showSaved.value) {
    return (
      <span class="flex items-center gap-1 text-xs text-green-600">
        <span class="inline-block w-1.5 h-1.5 rounded-full bg-green-500" />
        Salvo
      </span>
    );
  }
  return null;
}

export function App() {
  useEffect(() => {
    loadFromStorage();
  }, []);

  return (
    <div class="min-w-[360px] font-sans text-sm">
      <nav class="flex items-center border-b px-1">
        <button
          onClick={() => (activeView.value = 'controle')}
          class={
            activeView.value === 'controle'
              ? 'px-3 py-2 border-b-2 border-blue-600 text-blue-600'
              : 'px-3 py-2 text-gray-600'
          }
        >
          Controle
        </button>
        <button
          onClick={() => (activeView.value = 'listas')}
          class={
            activeView.value === 'listas'
              ? 'px-3 py-2 border-b-2 border-blue-600 text-blue-600'
              : 'px-3 py-2 text-gray-600'
          }
        >
          Listas
        </button>
        <div class="ml-auto pr-2">
          <SaveStatus />
        </div>
      </nav>

      {activeView.value === 'controle' && <ControlView />}
      {activeView.value === 'listas' && <ListsView />}
    </div>
  );
}
