import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { IconButton } from './IconButton';

export type DrawerSide = 'right' | 'left' | 'bottom';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  side?: DrawerSide;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

const SIDE_LAYOUT: Record<DrawerSide, { container: string; panel: string; animation: string }> = {
  right: {
    container: 'justify-end items-stretch',
    panel: 'w-full sm:max-w-md h-full rounded-none sm:rounded-l-[var(--radius-modal)]',
    animation: '[animation:drawer-slide-right_220ms_var(--ease-out)]',
  },
  left: {
    container: 'justify-start items-stretch',
    panel: 'w-full sm:max-w-md h-full rounded-none sm:rounded-r-[var(--radius-modal)]',
    animation: '[animation:drawer-slide-left_220ms_var(--ease-out)]',
  },
  bottom: {
    container: 'justify-center items-end',
    panel: 'w-full max-w-2xl max-h-[85vh] rounded-t-[var(--radius-modal)]',
    animation: '[animation:drawer-slide-bottom_220ms_var(--ease-out)]',
  },
};

export function Drawer({
  open,
  onClose,
  title,
  side = 'right',
  children,
  footer,
  className = '',
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const layout = SIDE_LAYOUT[side];

  return (
    <div
      className={`fixed inset-0 z-50 flex ${layout.container}`}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Drawer'}
    >
      <div
        className="fixed inset-0 bg-ink/50 backdrop-blur-[2px] transition-opacity duration-200 ease-out"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 bg-surface border border-border shadow-card-hover flex flex-col overflow-hidden ${layout.panel} ${layout.animation} ${className}`}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border shrink-0">
          {title ? (
            <h2 className="font-display text-2xl text-ink tracking-tight uppercase">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <IconButton variant="ghost" aria-label="Close drawer" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-border bg-cream shrink-0">{footer}</div>
        )}
      </div>
    </div>
  );
}
