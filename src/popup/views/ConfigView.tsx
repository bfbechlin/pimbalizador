import { signal } from '@preact/signals';
import { config, lists, activeLists, setConfig, editMessage, runState } from '../state';

const openPopover = signal<string | null>(null);

const POPOVERS: Record<string, string> = {
  velocidade: 'Quantas mensagens por minuto (ex: 4 = 1 a cada 15s)',
  variacao: 'Aleatoriedade no intervalo. 20% → o tempo varia ±20% do valor base',
  modo: 'Aleatório: sorteia. Ponderado: usa pesos por mensagem. Sequencial: em ordem',
  lista: 'Lista de mensagens usada no envio',
};

function InfoBtn({ id, align = 'left' }: { id: string; align?: 'left' | 'center' | 'right' }) {
  const posClass =
    align === 'right' ? 'right-0' :
    align === 'center' ? 'left-1/2 -translate-x-1/2' :
    'left-0';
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
        <div class={`absolute z-20 top-5 w-48 bg-white border border-gray-200 rounded shadow-md text-xs text-gray-700 p-2 leading-snug ${posClass}`}>
          {POPOVERS[id]}
        </div>
      )}
    </span>
  );
}

export function ConfigView() {
  const cfg = config.value;
  const allLists = lists.value;
  const activeListsVal = activeLists.value;
  const disabled = runState.value === 'running';

  return (
    <div class="flex flex-col gap-2" onClick={() => { if (openPopover.value) openPopover.value = null; }}>
      <div class="flex gap-2 items-end">
        <div class="flex-1 min-w-0">
          <label class="text-xs text-gray-500">Velocidade<InfoBtn id="velocidade" /></label>
          <input
            type="number" min="1"
            value={cfg.msgsPerMin}
            disabled={disabled}
            onInput={(e) => setConfig({ msgsPerMin: Number((e.target as HTMLInputElement).value) })}
            class="w-full border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
        <div class="flex-1 min-w-0">
          <label class="text-xs text-gray-500">Variação %<InfoBtn id="variacao" align="center" /></label>
          <input
            type="number" min="0" max="100"
            value={cfg.variancePct}
            disabled={disabled}
            onInput={(e) => setConfig({ variancePct: Number((e.target as HTMLInputElement).value) })}
            class="w-full border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>
        <div class="flex-none flex flex-col">
          <label class="text-xs text-gray-500">Modo<InfoBtn id="modo" align="right" /></label>
          <select
            value={cfg.mode}
            disabled={disabled}
            onChange={(e) => setConfig({ mode: (e.target as HTMLSelectElement).value as typeof cfg.mode })}
            class="border rounded px-2 py-1 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="random">Aleatório</option>
            <option value="weighted">Ponderado</option>
            <option value="sequential">Sequencial</option>
          </select>
        </div>
      </div>

      <div>
        <label class="text-xs text-gray-500">Lista<InfoBtn id="lista" /></label>
        <div class="flex flex-wrap gap-1 mt-1">
          {allLists.map((l) => {
            const selected = cfg.activeListIds.includes(l.id);
            return (
              <span
                key={l.id}
                class={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs cursor-pointer select-none border ${
                  selected
                    ? 'bg-highlight border-secondary text-secondary'
                    : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200'
                } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
                onClick={() => {
                  if (disabled) return;
                  const ids = selected
                    ? cfg.activeListIds.filter((id) => id !== l.id)
                    : [...cfg.activeListIds, l.id];
                  setConfig({ activeListIds: ids });
                }}
              >
                {l.name}
                {selected && (
                  <button
                    class="ml-0.5 text-secondary hover:text-secondary/70 leading-none"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (disabled) return;
                      setConfig({ activeListIds: cfg.activeListIds.filter((id) => id !== l.id) });
                    }}
                    type="button"
                  >×</button>
                )}
              </span>
            );
          })}
          {allLists.length === 0 && (
            <span class="text-xs text-gray-400">Nenhuma lista criada</span>
          )}
        </div>
      </div>

      {cfg.mode === 'weighted' && activeListsVal.length > 0 && (
        <div class="flex flex-col gap-1">
          <span class="text-xs text-gray-500">Pesos por mensagem</span>
          {activeListsVal.map((al) => (
            <div key={al.id} class="flex flex-col gap-0.5">
              {activeListsVal.length > 1 && (
                <span class="text-xs font-medium text-gray-600 mt-1">{al.name}</span>
              )}
              {al.messages.map((msg) => (
                <div key={msg.id} class={`flex items-center gap-2 ${activeListsVal.length > 1 ? 'pl-2' : ''}`}>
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
          ))}
        </div>
      )}
    </div>
  );
}
