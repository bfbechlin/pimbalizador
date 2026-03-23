import { signal } from '@preact/signals';
import { loadFromStorage } from '../state';
import { getStorageKey, setStorageKey } from '../../shared/storage';

const debugEnabled = signal(false);
getStorageKey('debug').then((v) => {
  debugEnabled.value = v ?? false;
});

export function AdminView() {
  async function handleReset() {
    if (confirm('Resetar dados: Isso apagará todas as listas e configurações. Confirmar?')) {
      await chrome.storage.local.clear();
      await loadFromStorage();
    }
  }

  return (
    <div class="flex flex-col gap-4 p-4">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">ADMINISTRAÇÃO</p>

      <div class="flex flex-col gap-2">
        <div class="flex justify-between text-sm">
          <span class="text-gray-500">Versão</span>
          <span class="text-gray-800">{chrome.runtime.getManifest().version}</span>
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-gray-500">Descrição</span>
          <span class="text-gray-800 text-right max-w-[200px]">
            {chrome.runtime.getManifest().description || 'Pimbalizador'}
          </span>
        </div>
      </div>

      <div class="flex items-center justify-between">
        <span class="text-sm text-gray-700">Modo debug</span>
        <button
          type="button"
          onClick={async () => {
            const next = !debugEnabled.value;
            debugEnabled.value = next;
            await setStorageKey('debug', next);
          }}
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

      <div class="flex flex-col gap-2">
        <button
          type="button"
          onClick={handleReset}
          class="w-full px-3 py-2 bg-red-600 text-white text-sm font-semibold rounded hover:bg-red-700"
        >
          Resetar dados
        </button>
        <p class="text-xs text-gray-500">Apaga todos os dados salvos e reinicia o estado.</p>
      </div>
    </div>
  );
}
