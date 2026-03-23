import { signal, effect } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { loadFromStorage, isDirty, isSaving } from './state';
import { ControlView } from './views/ControlView';
import { MensagensView } from './views/MensagensView';
import { AdminView } from './views/AdminView';

type View = 'controle' | 'mensagens' | 'admin';

const activeView = signal<View>('controle');
const showSaved = signal(false);
const adminAuthed = signal(false);
const showPasswordInput = signal(false);
const passwordDraft = signal('');
const passwordError = signal(false);
let savedTimer: ReturnType<typeof setTimeout> | null = null;
let wasEverDirty = false;

effect(() => {
  if (isDirty.value) {
    wasEverDirty = true;
    showSaved.value = false;
    if (savedTimer) {
      clearTimeout(savedTimer);
      savedTimer = null;
    }
  } else if (!isSaving.value && wasEverDirty) {
    showSaved.value = true;
    if (savedTimer) clearTimeout(savedTimer);
    savedTimer = setTimeout(() => {
      showSaved.value = false;
    }, 2000);
  }
});

function SaveStatus() {
  if (isSaving.value) return <span class="text-xs text-gray-400">Salvando...</span>;
  if (showSaved.value) {
    return (
      <span class="flex items-center gap-1 text-xs text-green-600">
        <span class="inline-block w-1.5 h-1.5 rounded-full bg-green-500" />
        Salvo
      </span>
    );
  }
  return null;
}

function PasswordGate() {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function submit() {
    if (passwordDraft.value === '#123') {
      adminAuthed.value = true;
      activeView.value = 'admin';
      showPasswordInput.value = false;
      passwordDraft.value = '';
      passwordError.value = false;
    } else {
      passwordError.value = true;
      passwordDraft.value = '';
    }
  }

  return (
    <div class="flex flex-col gap-2 p-3">
      <p class="text-xs text-gray-500">Senha para acessar Admin:</p>
      <div class="flex gap-2">
        <input
          ref={inputRef}
          type="password"
          value={passwordDraft.value}
          class="flex-1 bg-white border border-gray-300 text-gray-900 rounded px-2 py-1 text-sm outline-none focus:border-secondary"
          onInput={(e) => {
            passwordDraft.value = (e.target as HTMLInputElement).value;
            passwordError.value = false;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') {
              showPasswordInput.value = false;
              passwordDraft.value = '';
              passwordError.value = false;
            }
          }}
        />
        <button
          type="button"
          onClick={submit}
          class="px-3 py-1 text-sm bg-secondary text-white rounded hover:bg-secondary/90"
        >
          OK
        </button>
      </div>
      {passwordError.value && <p class="text-xs text-red-500">Senha incorreta</p>}
    </div>
  );
}

export function App() {
  useEffect(() => {
    loadFromStorage();
  }, []);

  function handleAdminClick() {
    if (adminAuthed.value) {
      activeView.value = 'admin';
    } else {
      showPasswordInput.value = true;
      activeView.value = 'controle';
    }
  }

  const tabBtn = (view: View, label: string, onClick?: () => void) => (
    <button
      onClick={
        onClick ??
        (() => {
          activeView.value = view;
          showPasswordInput.value = false;
        })
      }
      class={
        activeView.value === view
          ? 'px-3 py-2 text-[11px] font-semibold uppercase tracking-wide border-b-2 border-secondary text-secondary'
          : 'px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400 hover:text-gray-700'
      }
    >
      {label}
    </button>
  );

  return (
    <div class="min-w-[380px] bg-white text-gray-900 font-sans text-sm">
      <nav class="flex items-center border-b border-gray-200 px-1 bg-white">
        {tabBtn('controle', 'Controle')}
        {tabBtn('mensagens', 'Mensagens')}
        {tabBtn('admin', 'Admin', handleAdminClick)}
        <div class="ml-auto pr-2">
          <SaveStatus />
        </div>
      </nav>

      {showPasswordInput.value && <PasswordGate />}
      {!showPasswordInput.value && activeView.value === 'controle' && <ControlView />}
      {!showPasswordInput.value && activeView.value === 'mensagens' && <MensagensView />}
      {!showPasswordInput.value && activeView.value === 'admin' && adminAuthed.value && (
        <AdminView />
      )}
      <footer class="flex justify-between px-2 py-1 border-t border-gray-100">
        <span class="text-xs text-gray-400">Pimbalizador</span>
        <button
          type="button"
          class="text-xs text-gray-400 hover:text-gray-600"
          onClick={() => chrome.tabs.create({ url: 'https://github.com/bfbechlin' })}
        >
          bfbechlin
        </button>
      </footer>
    </div>
  );
}
