import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { IconButton } from './IconButton';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  message: string;
  title?: string;
  variant?: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
  className?: string;
}

const TOAST_STYLES: Record<
  ToastVariant,
  { border: string; iconColor: string; Icon: typeof Info }
> = {
  success: { border: 'border-success/40', iconColor: 'text-success', Icon: CheckCircle2 },
  error: { border: 'border-danger/40', iconColor: 'text-danger', Icon: AlertCircle },
  warning: { border: 'border-warning/60', iconColor: 'text-warning', Icon: AlertTriangle },
  info: { border: 'border-border', iconColor: 'text-primary', Icon: Info },
};

export function Toast({
  message,
  title,
  variant = 'info',
  actionLabel,
  onAction,
  onClose,
  className = '',
}: ToastProps) {
  const { border, iconColor, Icon } = TOAST_STYLES[variant];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-3 bg-surface border ${border} rounded-card shadow-card-hover px-4 py-3 text-sm text-body transition-all duration-200 ease-out max-w-md ${className}`}
    >
      <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="flex-1 space-y-0.5 min-w-0">
        {title && <p className="font-bold text-ink">{title}</p>}
        <p className="text-body leading-snug">{message}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-3 py-1.5 rounded-pill bg-primary-soft text-primary text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
      {onClose && (
        <IconButton
          variant="ghost"
          aria-label="Dismiss notification"
          onClick={onClose}
          className="-mr-2 -my-1"
        >
          <X className="w-4 h-4" />
        </IconButton>
      )}
    </div>
  );
}
