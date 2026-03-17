import { config, lists, activeList, setConfig, editMessage } from '../state';

export function ConfigView() {
  const cfg = config.value;
  const al = activeList.value;
  const allLists = lists.value;

  return (
    <div class="flex flex-col gap-3 p-3">
      <div>
        <label class="text-xs text-gray-500">Msgs/min</label>
        <input
          type="number"
          min="1"
          value={cfg.msgsPerMin}
          onInput={(e) => setConfig({ msgsPerMin: Number((e.target as HTMLInputElement).value) })}
          class="w-full border rounded px-2 py-1"
        />
      </div>

      <div>
        <label class="text-xs text-gray-500">Variância +/- %</label>
        <input
          type="number"
          min="0"
          max="100"
          value={cfg.variancePct}
          onInput={(e) => setConfig({ variancePct: Number((e.target as HTMLInputElement).value) })}
          class="w-full border rounded px-2 py-1"
        />
      </div>

      <div>
        <label class="text-xs text-gray-500">Modo</label>
        <select
          value={cfg.mode}
          onChange={(e) =>
            setConfig({ mode: (e.target as HTMLSelectElement).value as typeof cfg.mode })
          }
          class="w-full border rounded px-2 py-1"
        >
          <option value="random">Aleatório</option>
          <option value="weighted">Ponderado</option>
          <option value="sequential">Sequencial</option>
        </select>
      </div>

      <div>
        <label class="text-xs text-gray-500">Lista ativa</label>
        <select
          value={cfg.activeListId}
          onChange={(e) => setConfig({ activeListId: (e.target as HTMLSelectElement).value })}
          class="w-full border rounded px-2 py-1"
        >
          {allLists.length === 0 && <option value="">Nenhuma lista</option>}
          {allLists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      {cfg.mode === 'weighted' && al && (
        <div class="flex flex-col gap-2">
          <span class="text-xs text-gray-500">Pesos por mensagem</span>
          {al.messages.map((msg) => (
            <div key={msg.id} class="flex items-center gap-2">
              <span class="flex-1 text-xs truncate">{msg.text}</span>
              <input
                type="number"
                min="0"
                value={msg.weight}
                onInput={(e) =>
                  editMessage(al.id, msg.id, {
                    weight: Number((e.target as HTMLInputElement).value),
                  })
                }
                class="w-16 border rounded px-2 py-1 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
