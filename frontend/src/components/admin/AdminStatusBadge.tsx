import {
  Bike,
  CheckCircle2,
  Clock,
  Flame,
  PackageCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { AdminOrderStatus } from '../../types/admin';

interface AdminStatusBadgeProps {
  status: AdminOrderStatus;
}

const STATUS_STYLE_MAP: Record<
  AdminOrderStatus,
  { bg: string; text: string; border: string; icon: typeof Sparkles }
> = {
  New: {
    bg: 'bg-primary-soft',
    text: 'text-primary-dark',
    border: 'border-primary/25',
    icon: Sparkles,
  },
  Confirmed: {
    bg: 'bg-emerald-50',
    text: 'text-success',
    border: 'border-success/25',
    icon: CheckCircle2,
  },
  Preparing: {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-warning/40',
    icon: Flame,
  },
  'Ready for Pickup': {
    bg: 'bg-sky-50',
    text: 'text-sky-800',
    border: 'border-sky-200',
    icon: PackageCheck,
  },
  'Out for Delivery': {
    bg: 'bg-orange-50',
    text: 'text-orange-800',
    border: 'border-orange-200',
    icon: Bike,
  },
  Completed: {
    bg: 'bg-emerald-50',
    text: 'text-success',
    border: 'border-success/30',
    icon: CheckCircle2,
  },
  Cancelled: {
    bg: 'bg-red-50',
    text: 'text-danger',
    border: 'border-danger/25',
    icon: XCircle,
  },
};

export function AdminStatusBadge({ status }: AdminStatusBadgeProps) {
  const style = STATUS_STYLE_MAP[status] ?? {
    bg: 'bg-cream',
    text: 'text-body',
    border: 'border-border',
    icon: Clock,
  };
  const Icon = style.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill text-xs font-semibold border whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
