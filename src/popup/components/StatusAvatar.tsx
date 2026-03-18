import type { ChatStatus } from '../../shared/types';

interface StatusAvatarProps {
  runState: 'running' | 'stopped';
  chatStatus: ChatStatus;
}

export function StatusAvatar({ runState, chatStatus }: StatusAvatarProps) {
  let bgClass: string;
  let label: string;

  if (runState === 'running') {
    bgClass = 'bg-secondary';
    label = 'STATUS RODANDO';
  } else if (chatStatus === 'not-found' || chatStatus === 'error') {
    bgClass = 'bg-red-500';
    label = 'STATUS ERRO';
  } else {
    bgClass = 'bg-zinc-500';
    label = 'STATUS PARADO';
  }

  return (
    <div class="flex flex-col items-center gap-1">
      <div class={`w-12 h-12 rounded-full ${bgClass}`} />
      <span class="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{label}</span>
    </div>
  );
}
