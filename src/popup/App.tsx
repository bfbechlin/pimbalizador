import { signal } from '@preact/signals';
import type { ToContent, ToPopup } from '../shared/messages';

const DEBUG = false;

const status = signal<'active' | 'not-found' | 'error' | 'unknown'>('unknown');

const STATUS_LABEL: Record<typeof status.value, string> = {
  active: 'Ativo',
  'not-found': 'Chat não encontrado',
  error: 'Erro',
  unknown: 'Verificando...',
};

chrome.runtime.onMessage.addListener((msg: ToPopup) => {
  if (msg.type === 'STATUS') {
    status.value = msg.status;
    if (DEBUG && msg.detail) console.log('[pimbalizador popup]', msg.detail);
  }
});

export function App() {
  async function sendTest() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    try {
      const msg: ToContent = { type: 'SEND_TEST', text: 'Teste pimbalizador' };
      await chrome.tabs.sendMessage(tab.id, msg);
    } catch {
      status.value = 'error';
    }
  }

  return (
    <div class="p-4 w-64 font-sans text-sm">
      <p class="mb-3">
        Status: <span class="font-medium">{STATUS_LABEL[status.value]}</span>
      </p>
      <button
        onClick={sendTest}
        class="w-full px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Enviar mensagem de teste
      </button>
    </div>
  );
}
