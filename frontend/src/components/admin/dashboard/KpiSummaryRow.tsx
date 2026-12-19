import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import type { AdminKpiMetric } from '../../../types/admin';
import { AdminCard } from '../AdminCard';

interface KpiSummaryRowProps {
  metrics: AdminKpiMetric[];
}

const KPI_ICON_MAP = {
  new: ShoppingBag,
  active: Clock,
  completed: CheckCircle2,
  cancelled: XCircle,
  sales: BarChart3,
} as const;

const ACCENT_STYLES: Record<
  AdminKpiMetric['accent'],
  {
    iconBg: string;
    iconColor: string;
    stroke: string;
    trendColor: string;
  }
> = {
  red: {
    iconBg: 'bg-primary-soft',
    iconColor: 'text-primary',
    stroke: '#d62828',
    trendColor: 'text-primary-dark',
  },
  yellow: {
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    stroke: '#f4b400',
    trendColor: 'text-success',
  },
  green: {
    iconBg: 'bg-emerald-50',
    iconColor: 'text-success',
    stroke: '#1f9d55',
    trendColor: 'text-success',
  },
};

function buildSparklinePath(points: number[], width = 64, height = 24): string {
  if (points.length === 0) return '';
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const padY = 3;

  const coords = points.map((val, idx) => {
    const x = (idx / Math.max(points.length - 1, 1)) * width;
    const y = height - padY - ((val - min) / range) * (height - padY * 2);
    return { x, y };
  });

  if (coords.length === 1) {
    return `M ${coords[0].x} ${coords[0].y}`;
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

export function KpiSummaryRow({ metrics }: KpiSummaryRowProps) {
  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
    >
      {metrics.map((metric) => {
        const Icon = KPI_ICON_MAP[metric.id];
        const styles = ACCENT_STYLES[metric.accent];
        const TrendIcon = metric.trendDirection === 'up' ? ArrowUpRight : ArrowDownRight;
        const trendTextColor =
          metric.id === 'cancelled'
            ? 'text-primary-dark'
            : metric.id === 'new'
              ? 'text-success'
              : styles.trendColor;
        const sparkPath = buildSparklinePath(metric.sparkline);

        return (
          <AdminCard
            key={metric.id}
            padding="md"
            className="h-full flex flex-col justify-between gap-3 transition-shadow duration-200 hover:shadow-card-hover"
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-11 h-11 rounded-full ${styles.iconBg} ${styles.iconColor} flex items-center justify-center shrink-0`}
                aria-hidden="true"
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted truncate">{metric.label}</p>
                <p className="font-display text-[28px] leading-[1.1] tracking-tight text-ink tabular-nums mt-1">
                  {metric.value}
                </p>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 pt-1">
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-bold tabular-nums ${trendTextColor}`}
              >
                <TrendIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{metric.trend}</span>
              </span>

              <svg
                width="64"
                height="24"
                viewBox="0 0 64 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  d={sparkPath}
                  stroke={styles.stroke}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </AdminCard>
        );
      })}
    </section>
  );
}
