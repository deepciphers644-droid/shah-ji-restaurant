import { Check, Plus } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

export type IconButtonVariant = 'primary' | 'secondary' | 'ghost' | 'dark' | 'surface';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  'aria-label': string;
}

const ICON_VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  primary: 'bg-primary text-on-primary border border-transparent hover:bg-primary-dark',
  secondary: 'bg-surface text-primary border border-primary hover:bg-primary-soft',
  ghost: 'bg-transparent text-ink border border-transparent hover:bg-cream',
  dark: 'bg-ink text-on-primary border border-transparent hover:bg-body',
  surface: 'bg-surface text-ink border border-border hover:bg-cream',
};

export function IconButton({
  variant = 'surface',
  className = '',
  type = 'button',
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-pill shrink-0 transition-all duration-200 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${ICON_VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

interface AddButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  'aria-label'?: string;
  added?: boolean;
}

export function AddButton({
  'aria-label': ariaLabel = 'Add to cart',
  added = false,
  className = '',
  type = 'button',
  ...props
}: AddButtonProps) {
  return (
    <IconButton
      type={type}
      variant="primary"
      aria-label={ariaLabel}
      className={`shadow-card focus-visible:ring-offset-surface ${
        added
          ? '!bg-success hover:!bg-success [animation:cart-qty-bump_340ms_var(--ease-out)]'
          : ''
      } ${className}`}
      {...props}
    >
      {added ? (
        <Check className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
      ) : (
        <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
      )}
    </IconButton>
  );
}
