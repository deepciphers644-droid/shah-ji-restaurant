import type { ButtonHTMLAttributes } from 'react';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function Chip({
  active = false,
  className = '',
  children,
  type = 'button',
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={`inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-pill text-sm font-medium whitespace-nowrap shrink-0 border transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-cream cursor-pointer ${
        active
          ? 'bg-primary border-primary text-on-primary font-bold shadow-card'
          : 'bg-surface border-border text-body hover:border-primary hover:text-primary'
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
