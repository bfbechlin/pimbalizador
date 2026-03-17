import { signal } from '@preact/signals';
import { config, lists, activeList, setConfig, editMessage, runState } from '../state';

const openPopover = signal<string | null>(null);

const POPOVERS: Record<string, string> = {
  velocidade: 'Quantas mensagens por minuto (ex: 4 = 1 a cada 15s)',
  variacao: 'Aleatoriedade no intervalo. 20% → o tempo varia ±20% do valor base',
  modo: 'Aleatório: sorteia. Ponderado: usa pesos por mensagem. Sequencial: em ordem',
  lista: 'Lista de mensagens usada no envio',
};

function InfoBtn({ id }: { id: string }) {
  return (
    <span class="relative inline-block ml-1">
      <button
        class="text-gray-400 hover:text-gray-600 text-xs leading-none"
        onClick={(e) => {
          e.stopPropagation();
          openPopover.value = openPopover.value === id ? null : id;
        }}
        type="button"
      >ⓘ</button>
      {openPopover.value === id && (
        <div class="absolute z-20 left-0 top-5 w-48 bg-white border border-gray-200 rounded shadow-md text-xs text-gray-700 p-2 leading-snug">
          {POPOVERS[id]}
        </div>
      )}
    </span>
  );
}

export function ConfigView() {
  const cfg = config.value;
  const al = activeList.value;
  const allLists = lists.value;
  const disabled = runState.value === 'running';

  return (
    <div class="flex flex-col gap-2" onClick={() => { if (openPopover.value) openPopover.value = null; }}>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="text-xs text-gray-500">Velocidade<InfoBtn id="velocidade" /></label>
          <input
            type="number" min="1"
            value={cfg.msgsPerMin}
            disabled={disabled}
            onInput={(e) => setConfig({ msgsPerMin: Number((e.target as HTMLInputElement).value) })}
            class="w-full border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label class="text-xs text-gray-500">Variação %<InfoBtn id="variacao" /></label>
          <input
            type="number" min="0" max="100"
            value={cfg.variancePct}
            disabled={disabled}
            onInput={(e) => setConfig({ variancePct: Number((e.target as HTMLInputElement).value) })}
            class="w-full border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="text-xs text-gray-500">Modo<InfoBtn id="modo" /></label>
          <select
            value={cfg.mode}
            disabled={disabled}
            onChange={(e) => setConfig({ mode: (e.target as HTMLSelectElement).value as typeof cfg.mode })}
            class="w-full border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="random">Aleatório</option>
            <option value="weighted">Ponderado</option>
            <option value="sequential">Sequencial</option>
          </select>
        </div>
        <div>
          <label class="text-xs text-gray-500">Lista<InfoBtn id="lista" /></label>
          <select
            value={cfg.activeListId}
            disabled={disabled}
            onChange={(e) => setConfig({ activeListId: (e.target as HTMLSelectElement).value })}
            class="w-full border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {allLists.length === 0 && <option value="">Nenhuma lista</option>}
            {allLists.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      {cfg.mode === 'weighted' && al && (
        <div class="flex flex-col gap-1">
          <span class="text-xs text-gray-500">Pesos por mensagem</span>
          {al.messages.map((msg) => (
            <div key={msg.id} class="flex items-center gap-2">
              <span class="flex-1 text-xs truncate">{msg.text}</span>
              <input
                type="number" min="0"
                value={msg.weight}
                disabled={disabled}
                onInput={(e) => editMessage(al.id, msg.id, { weight: Number((e.target as HTMLInputElement).value) })}
                class="w-14 border rounded px-2 py-1 text-xs disabled:opacity-50"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
