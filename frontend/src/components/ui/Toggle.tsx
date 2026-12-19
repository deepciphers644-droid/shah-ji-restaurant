export interface ToggleOption<T extends string> {
  value: T;
  label: string;
}

interface ToggleProps<T extends string> {
  options: ToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function Toggle<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'Toggle selection',
  className = '',
}: ToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center p-1 bg-surface border border-border rounded-pill ${className}`}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={`min-h-[44px] px-5 py-2 rounded-pill text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer ${
              isActive
                ? 'bg-primary text-on-primary shadow-card'
                : 'bg-transparent text-body hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
