import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { StepperInput } from '../components/StepperInput';
import { ModeDropdown } from '../components/ModeDropdown';
import {
  runState,
  chatStatus,
  config,
  lists,
  activeLists,
  nextMessagePreview,
  rateWarning,
  nextSendAt,
  setConfig,
  editMessage,
} from '../state';
import { sendToContent } from '../../shared/messaging';
import type { SendConfig, MessageItem } from '../../shared/types';

type StartPayload = {
  config: SendConfig;
  messages: MessageItem[];
  mode: SendConfig['mode'];
  activeListName?: string;
};

function buildStartPayload(): StartPayload | null {
  const als = activeLists.value;
  const cfg = config.value;
  if (als.length === 0) return null;
  const messages = als.flatMap((l) => l.messages);
  return {
    config: cfg,
    messages,
    mode: cfg.mode,
    activeListName: als.map((l) => l.name).join(', '),
  };
}

const CHAT_STATUS_LABEL: Record<typeof chatStatus.value, string> = {
  active: 'Chat conectado',
  'not-found': 'Nenhuma conexão de chat',
  error: 'Erro de chat',
  unknown: 'Verificando...',
};

const CHAT_STATUS_TOOLTIP: Record<typeof chatStatus.value, string> = {
  active: 'Chat da live encontrado e conectado',
  'not-found': 'Chat não encontrado na aba ativa',
  error: 'Erro ao conectar com o chat',
  unknown: 'Aguardando verificação do chat',
};

const MODE_LABEL: Record<SendConfig['mode'], string> = {
  random: 'Aleatório',
  weighted: 'Ponderado',
  sequential: 'Sequencial',
};

const POPOVERS: Record<string, string> = {
  velocidade: 'Quantas mensagens por minuto (ex: 4 = 1 a cada 15s)',
  variacao: 'Aleatoriedade no intervalo. 20% → o tempo varia ±20% do valor base',
  modo: 'Aleatório: sorteia. Ponderado: usa pesos por mensagem. Sequencial: em ordem',
};

const openPopover = signal<string | null>(null);

function InfoIcon({ id, align = 'left' }: { id: string; align?: 'left' | 'center' | 'right' }) {
  const posClass =
    align === 'center' ? 'left-1/2 -translate-x-1/2' : align === 'right' ? 'right-0' : 'left-0';
  return (
    <span
      class="relative inline-block ml-0.5"
      onMouseEnter={() => {
        openPopover.value = id;
      }}
      onMouseLeave={() => {
        openPopover.value = null;
      }}
    >
      <span class="text-gray-500 hover:text-gray-400 text-xs leading-none cursor-default">ⓘ</span>
      {openPopover.value === id && (
        <div
          class={`absolute z-20 top-5 w-48 bg-white border border-gray-200 rounded shadow-lg text-xs text-gray-600 p-2 leading-snug ${posClass}`}
        >
          {POPOVERS[id]}
        </div>
      )}
    </span>
  );
}

export function ControlView() {
  const running = runState.value === 'running';
  const activeListsVal = activeLists.value;
  const hasActiveLists = activeListsVal.length > 0;
  const hasMessages = activeListsVal.some((l) => l.messages.length > 0);
  const preview = nextMessagePreview.value;
  const warning = rateWarning.value;
  const cfg = config.value;
  const allLists = lists.value;
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shortcutLabel, setShortcutLabel] = useState<string | null>(null);
  const [onYoutube, setOnYoutube] = useState(true);

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs[0]?.url ?? '';
      setOnYoutube(url.includes('youtube.com'));
    });
  }, []);

  useEffect(() => {
    try {
      chrome.commands.getAll((cmds) => {
        const cmd = cmds.find((c) => c.name === 'toggle-sending');
        if (cmd?.shortcut) {
          const parts = cmd.shortcut.split('+');
          const formatted = parts
            .map((p) => {
              if (p === 'Command') return '⌘';
              if (p === 'Shift') return '⇧';
              return p;
            })
            .join('');
          setShortcutLabel(formatted);
        }
      });
    } catch {
      // no-op
    }
  }, []);

  useEffect(() => {
    const t = nextSendAt.value;
    if (!t) {
      setCountdown(null);
      return;
    }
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

  const status = chatStatus.value;

  const dotColor = running
    ? 'bg-secondary'
    : status === 'not-found' || status === 'error'
      ? 'bg-red-500'
      : 'bg-gray-400';
  const statusWord = running
    ? 'RODANDO'
    : status === 'not-found' || status === 'error'
      ? 'ERRO'
      : 'PARADO';

  return (
    <div class="flex flex-col gap-4 p-4">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
        PAINEL DE CONTROLE
      </p>

      {!onYoutube ? (
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full flex-shrink-0 bg-yellow-400" />
          <span class="text-xs font-semibold text-gray-700">FORA</span>
          <span class="flex-1" />
          <span class="text-xs text-gray-500">Abra o YouTube para usar</span>
        </div>
      ) : (
        <div class="flex items-center gap-2">
          <span class={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${dotColor}`} />
          <span class="text-xs font-semibold text-gray-700">{statusWord}</span>
          <span class="flex-1" />
          <span class="text-xs text-gray-500">{CHAT_STATUS_LABEL[status]}</span>
          <span class="text-gray-400 cursor-default text-xs" title={CHAT_STATUS_TOOLTIP[status]}>
            ⓘ
          </span>
        </div>
      )}

      <p class="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
        CONFIGURAÇÕES DO BOT
      </p>

      <div class="grid grid-cols-3 gap-3">
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-gray-500">
            Velocidade <InfoIcon id="velocidade" />
          </span>
          <StepperInput
            value={cfg.msgsPerMin}
            min={1}
            onChange={(v) => setConfig({ msgsPerMin: v })}
            disabled={running}
          />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-gray-500">
            Variação % <InfoIcon id="variacao" align="center" />
          </span>
          <StepperInput
            value={cfg.variancePct}
            min={0}
            max={100}
            onChange={(v) => setConfig({ variancePct: v })}
            disabled={running}
          />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-gray-500">
            Modo <InfoIcon id="modo" align="right" />
          </span>
          <ModeDropdown
            value={cfg.mode}
            onChange={(v) => setConfig({ mode: v })}
            disabled={running}
          />
        </div>
      </div>

      {warning && <p class="text-xs text-tertiary font-medium">Taxa alta — risco de shadowban</p>}

      <div>
        <span class="text-[11px] font-semibold text-gray-500">Lista Ativa</span>
        <div class="flex flex-wrap gap-1.5 mt-1">
          {allLists.map((l) => {
            const selected = cfg.activeListIds.includes(l.id);
            return (
              <span
                key={l.id}
                onClick={() => {
                  if (running) return;
                  const ids = selected
                    ? cfg.activeListIds.filter((id) => id !== l.id)
                    : [...cfg.activeListIds, l.id];
                  setConfig({ activeListIds: ids });
                }}
                class={`text-xs px-2.5 py-1 rounded-full cursor-pointer select-none border ${
                  selected
                    ? 'bg-highlight border-secondary text-secondary'
                    : 'bg-gray-100 border-gray-300 text-gray-600 hover:bg-gray-200'
                } ${running ? 'opacity-50 pointer-events-none' : ''}`}
              >
                {l.name}
              </span>
            );
          })}
          {allLists.length === 0 && <span class="text-xs text-gray-400">Nenhuma lista criada</span>}
        </div>
      </div>

      {cfg.mode === 'weighted' && activeListsVal.length > 0 && (
        <div class="flex flex-col gap-1">
          <span class="text-[11px] font-semibold text-gray-500">Pesos por mensagem</span>
          {activeListsVal.map((al) => (
            <div key={al.id} class="flex flex-col gap-0.5">
              {activeListsVal.length > 1 && (
                <span class="text-xs font-medium text-gray-500 mt-1">{al.name}</span>
              )}
              {al.messages.map((msg) => (
                <div
                  key={msg.id}
                  class={`flex items-center gap-2 ${activeListsVal.length > 1 ? 'pl-2' : ''}`}
                >
                  <span class="flex-1 text-xs truncate text-gray-700">{msg.text}</span>
                  <input
                    type="number"
                    min="0"
                    value={msg.weight}
                    disabled={running}
                    onInput={(e) =>
                      editMessage(al.id, msg.id, {
                        weight: Number((e.target as HTMLInputElement).value),
                      })
                    }
                    class="w-14 bg-gray-100 border border-gray-300 rounded px-2 py-1 text-xs text-gray-700 disabled:opacity-50"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      <button
        onClick={handleToggle}
        disabled={!hasActiveLists || !hasMessages || (!running && status !== 'active')}
        class={`w-full py-3 font-semibold rounded text-[13px] text-white disabled:opacity-50 disabled:cursor-not-allowed ${
          running ? 'bg-red-500 hover:bg-red-600' : 'bg-secondary hover:bg-secondary/90'
        }`}
      >
        {running ? 'PARAR BOT (DESATIVAR)' : 'INICIAR BOT (ATIVAR)'}
      </button>

      {hasActiveLists && preview !== null && (
        <div class="bg-gray-100 rounded p-3 flex flex-col gap-1 text-xs text-gray-500">
          {running && (
            <div>
              <span>Lista: </span>
              <span class="text-gray-700 font-medium">
                {activeListsVal.map((l) => l.name).join(', ') || '—'}
              </span>
              <span> · </span>
              <span>{cfg.msgsPerMin} msgs/min</span>
              <span> · </span>
              <span>{MODE_LABEL[cfg.mode]}</span>
            </div>
          )}
          <div>
            <span>Próxima: </span>
            <span class="text-gray-700 font-medium">{preview ?? '—'}</span>
            {running && countdown !== null && <span> · em {countdown}s</span>}
          </div>
        </div>
      )}

      {shortcutLabel && (
        <p class="text-[11px] text-gray-400 text-center">
          <kbd class="px-1.5 py-0.5 bg-gray-100 rounded text-gray-500 font-mono text-[11px]">
            {shortcutLabel}
          </kbd>{' '}
          inicia/para com o popup fechado
        </p>
      )}
    </div>
  );
}
