import { useEffect, useState } from 'preact/hooks';
import { runState, chatStatus, nextMessagePreview, rateWarning, activeList, activeLists, config, nextSendAt } from '../state';
import { sendToContent } from '../../shared/messaging';
import { ConfigView } from './ConfigView';
import type { SendConfig, MessageItem } from '../../shared/types';

type StartPayload = { config: SendConfig; messages: MessageItem[]; mode: SendConfig['mode'] };

function buildStartPayload(): StartPayload | null {
  const als = activeLists.value;
  const cfg = config.value;
  if (als.length === 0) return null;
  const messages = als.flatMap((l) => l.messages);
  return { config: cfg, messages, mode: cfg.mode };
}

const CHAT_STATUS_LABEL: Record<typeof chatStatus.value, string> = {
  active: 'Chat encontrado',
  'not-found': 'Chat não encontrado',
  error: 'Erro',
  unknown: 'Verificando...',
};

const MODE_LABEL: Record<SendConfig['mode'], string> = {
  random: 'Aleatório',
  weighted: 'Ponderado',
  sequential: 'Sequencial',
};


export function ControlView() {
  const running = runState.value === 'running';
  const activeListsVal = activeLists.value;
  const hasActiveLists = activeListsVal.length > 0;
  const al = activeListsVal[0] ?? null;
  const preview = nextMessagePreview.value;
  const warning = rateWarning.value;
  const cfg = config.value;
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shortcutLabel, setShortcutLabel] = useState<string | null>(null);

  useEffect(() => {
    try {
      chrome.commands.getAll((cmds) => {
        const cmd = cmds.find((c) => c.name === 'toggle-sending');
        if (cmd?.shortcut) {
          const parts = cmd.shortcut.split('+');
          const formatted = parts.map((p) => {
            if (p === 'Command') return '⌘';
            if (p === 'Shift') return '⇧';
            return p;
          }).join('');
          setShortcutLabel(formatted);
        }
      });
    } catch {
      // no-op
    }
  }, []);

  useEffect(() => {
    const t = nextSendAt.value;
    if (!t) { setCountdown(null); return; }
    const tick = () => setCountdown(Math.max(0, Math.ceil((t - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [nextSendAt.value]);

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
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class={running ? 'inline-block w-2 h-2 rounded-full bg-secondary' : 'inline-block w-2 h-2 rounded-full bg-gray-400'} />
          <span class="text-sm font-medium">{running ? 'Rodando' : 'Parado'}</span>
        </div>
        <div class="text-xs text-gray-500">
          Chat: {CHAT_STATUS_LABEL[chatStatus.value]}
        </div>
      </div>

      {running ? (
        <div class="flex flex-col gap-1 text-xs text-gray-600 bg-highlight rounded p-2">
          <div>
            <span class="text-gray-400">Lista: </span>
            <span class="font-medium">{activeListsVal.map(l => l.name).join(', ') || '—'}</span>
            <span class="text-gray-400"> · </span>
            <span>{cfg.msgsPerMin} msgs/min</span>
            <span class="text-gray-400"> · </span>
            <span>{MODE_LABEL[cfg.mode]}</span>
          </div>
          <div>
            <span class="text-gray-400">Próxima: </span>
            <span class="font-medium truncate">{preview ?? '—'}</span>
            {countdown !== null && (
              <span class="text-gray-400"> · em {countdown}s</span>
            )}
          </div>
        </div>
      ) : (
        <>
          {warning && (
            <div class="text-xs text-amber-600 font-medium">
              Taxa alta — risco de shadowban
            </div>
          )}
          <ConfigView />
        </>
      )}

      <button
        onClick={handleToggle}
        disabled={!hasActiveLists}
        title={!hasActiveLists ? 'Selecione uma lista ativa' : undefined}
        class={
          running
            ? 'w-full px-3 py-2 bg-tertiary text-white rounded hover:bg-tertiary/90 disabled:opacity-50 disabled:cursor-not-allowed'
            : 'w-full px-3 py-2 bg-secondary text-white rounded hover:bg-secondary/90 disabled:opacity-50 disabled:cursor-not-allowed'
        }
      >
        {running ? 'Parar' : 'Iniciar'}
      </button>
      {shortcutLabel && (
        <p class="text-xs text-gray-400 text-center">
          <kbd class="px-1 py-0.5 bg-gray-100 rounded text-gray-500 font-mono text-xs">{shortcutLabel}</kbd> inicia/para com o popup fechado
        </p>
      )}
    </div>
  );
}
