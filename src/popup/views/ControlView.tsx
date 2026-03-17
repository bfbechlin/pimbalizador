import { runState, chatStatus, nextMessagePreview, rateWarning, activeList, config } from '../state';
import { sendToContent } from '../../shared/messaging';
import { ConfigView } from './ConfigView';
import type { SendConfig, MessageItem } from '../../shared/types';

type StartPayload = { config: SendConfig; messages: MessageItem[]; mode: SendConfig['mode'] };

function buildStartPayload(): StartPayload | null {
  const al = activeList.value;
  const cfg = config.value;
  if (!al) return null;
  return { config: cfg, messages: al.messages, mode: cfg.mode };
}

const CHAT_STATUS_LABEL: Record<typeof chatStatus.value, string> = {
  active: 'Chat encontrado',
  'not-found': 'Chat não encontrado',
  error: 'Erro',
  unknown: 'Verificando...',
};

export function ControlView() {
  const running = runState.value === 'running';
  const al = activeList.value;
  const preview = nextMessagePreview.value;
  const warning = rateWarning.value;

  async function handleToggle() {
    if (running) {
      await sendToContent({ type: 'STOP' });
    } else {
      const payload = buildStartPayload();
      if (!payload) return;
      await sendToContent({ type: 'START', payload });
    }
  }

  return (
    <div class="flex flex-col gap-3 p-3">
      <div class="flex items-center gap-2">
        <span
          class={running ? 'inline-block w-2 h-2 rounded-full bg-green-500' : 'inline-block w-2 h-2 rounded-full bg-gray-400'}
        />
        <span class="text-sm font-medium">{running ? 'Rodando' : 'Parado'}</span>
      </div>

      <div>
        <span class="text-xs text-gray-500">Chat: </span>
        <span class="text-xs">{CHAT_STATUS_LABEL[chatStatus.value]}</span>
      </div>

      <div>
        <span class="text-xs text-gray-500">Próxima: </span>
        <span class="text-xs max-w-full truncate">{preview ?? '—'}</span>
      </div>

      {warning && (
        <div class="text-xs text-amber-600 font-medium">
          Taxa alta — risco de shadowban
        </div>
      )}

      <button
        onClick={handleToggle}
        disabled={!al}
        title={!al ? 'Selecione uma lista ativa' : undefined}
        class={
          running
            ? 'w-full px-3 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed'
            : 'w-full px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed'
        }
      >
        {running ? 'Parar' : 'Iniciar'}
      </button>

      <hr class="border-gray-200" />

      <ConfigView />
    </div>
  );
}
