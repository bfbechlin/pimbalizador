import { useEffect } from 'preact/hooks';
import { signal } from '@preact/signals';
import { loadFromStorage } from './state';
import { ControlView } from './views/ControlView';
import { ConfigView } from './views/ConfigView';
import { ListsView } from './views/ListsView';

const activeView = signal<'control' | 'lists' | 'config'>('control');

export function App() {
  useEffect(() => {
    loadFromStorage();
  }, []);

  return (
    <div class="min-w-[360px] font-sans text-sm">
      <nav class="flex border-b">
        <button
          onClick={() => (activeView.value = 'control')}
          class={
            activeView.value === 'control'
              ? 'px-4 py-2 border-b-2 border-blue-600 text-blue-600'
              : 'px-4 py-2 text-gray-600'
          }
        >
          Control
        </button>
        <button
          onClick={() => (activeView.value = 'lists')}
          class={
            activeView.value === 'lists'
              ? 'px-4 py-2 border-b-2 border-blue-600 text-blue-600'
              : 'px-4 py-2 text-gray-600'
          }
        >
          Listas
        </button>
        <button
          onClick={() => (activeView.value = 'config')}
          class={
            activeView.value === 'config'
              ? 'px-4 py-2 border-b-2 border-blue-600 text-blue-600'
              : 'px-4 py-2 text-gray-600'
          }
        >
          Config
        </button>
      </nav>

      {activeView.value === 'control' && <ControlView />}
      {activeView.value === 'lists' && <ListsView />}
      {activeView.value === 'config' && <ConfigView />}
    </div>
  );
}
