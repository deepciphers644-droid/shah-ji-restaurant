import { PieChart } from 'lucide-react';
import type { OrderActivityBreakdown } from '../../../types/admin';
import { AdminCard } from '../AdminCard';

interface OrderActivityCardProps {
  breakdown: OrderActivityBreakdown;
}

export function OrderActivityCard({ breakdown }: OrderActivityCardProps) {
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  const deliveryDash = (breakdown.deliveryPercent / 100) * circumference;
  const pickupDash = circumference - deliveryDash;

  return (
    <AdminCard padding="lg" className="h-full flex flex-col justify-between gap-4">
      <div className="flex items-center gap-3">
        <span
          className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <PieChart className="w-4 h-4" />
        </span>
        <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
          Order Activity
        </h2>
      </div>

      <div className="flex flex-col sm:flex-row xl:flex-col items-center justify-center gap-5 my-auto py-1">
        {/* Donut Chart */}
        <div className="relative w-[144px] h-[144px] shrink-0">
          <svg
            viewBox="0 0 144 144"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={`Order activity: ${breakdown.deliveryPercent}% Delivery, ${breakdown.pickupPercent}% Pickup`}
          >
            {/* Track background for empty state */}
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#f3ece0"
              strokeWidth={strokeWidth}
            />
            {/* Pickup segment (yellow) */}
            {breakdown.pickupPercent > 0 && (
              <circle
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke="#f4b400"
                strokeWidth={strokeWidth}
                strokeDasharray={`${pickupDash} ${circumference}`}
                strokeDashoffset={-deliveryDash}
              />
            )}
            {/* Delivery segment (Shah Ji Red) */}
            {breakdown.deliveryPercent > 0 && (
              <circle
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke="#d62828"
                strokeWidth={strokeWidth}
                strokeDasharray={`${deliveryDash} ${circumference}`}
                strokeLinecap="butt"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-3xl text-ink leading-none tabular-nums">
              {breakdown.deliveryPercent}%
            </span>
            <span className="text-xs font-medium text-muted mt-0.5">Delivery</span>
          </div>
        </div>

        {/* Legend with Percentages & Counts */}
        <div className="w-full space-y-2.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 text-ink font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"
                aria-hidden="true"
              />
              <span>Delivery</span>
            </span>
            <span className="font-bold text-ink tabular-nums">
              {breakdown.deliveryPercent}%{' '}
              <span className="text-xs font-normal text-muted">
                ({breakdown.deliveryCount})
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 text-ink font-medium">
              <span
                className="w-2.5 h-2.5 rounded-full bg-warning shrink-0"
                aria-hidden="true"
              />
              <span>Pickup</span>
            </span>
            <span className="font-bold text-ink tabular-nums">
              {breakdown.pickupPercent}%{' '}
              <span className="text-xs font-normal text-muted">
                ({breakdown.pickupCount})
              </span>
            </span>
          </div>
        </div>
      </div>
    </AdminCard>
  );
}
