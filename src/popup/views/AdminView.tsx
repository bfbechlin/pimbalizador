import { signal } from '@preact/signals';
import { loadFromStorage } from '../state';

const debugEnabled = signal(false);

export function AdminView() {
  async function handleReset() {
    await chrome.storage.local.clear();
    await loadFromStorage();
  }

  return (
    <div class="flex flex-col gap-3 p-3">
      <div class="flex items-center justify-between">
        <span class="text-sm font-medium text-gray-700">Modo debug</span>
        <button
          type="button"
          onClick={() => { debugEnabled.value = !debugEnabled.value; }}
          class={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
            debugEnabled.value ? 'bg-secondary' : 'bg-gray-300'
          }`}
        >
          <span
            class={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
              debugEnabled.value ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
      {debugEnabled.value && (
        <p class="text-xs text-secondary">Debug ativo — verifique o console</p>
      )}

      <hr class="border-gray-200" />

      <button
        type="button"
        onClick={handleReset}
        class="w-full px-3 py-2 bg-red-600 text-white text-sm rounded hover:bg-red-700"
      >
        Resetar memória
      </button>
      <p class="text-xs text-gray-400">Apaga todos os dados salvos e reinicia o estado.</p>
    </div>
  );
}
