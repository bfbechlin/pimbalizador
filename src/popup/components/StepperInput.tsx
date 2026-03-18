interface StepperInputProps {
  value: number;
  min: number;
  max?: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}

export function StepperInput({ value, min, max, onChange, disabled }: StepperInputProps) {
  return (
    <div class="flex items-center gap-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        class="w-7 h-7 flex items-center justify-center bg-gray-100 rounded text-gray-700 hover:bg-gray-200 disabled:opacity-40"
      >
        −
      </button>
      <span class="w-8 text-center text-sm tabular-nums">{value}</span>
      <button
        type="button"
        onClick={() => onChange(max !== undefined ? Math.min(max, value + 1) : value + 1)}
        disabled={disabled}
        class="w-7 h-7 flex items-center justify-center bg-gray-100 rounded text-gray-700 hover:bg-gray-200 disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
