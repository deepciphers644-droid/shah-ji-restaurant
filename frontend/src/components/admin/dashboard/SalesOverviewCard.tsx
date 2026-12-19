import { BarChart3, ChevronDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { SalesChartPeriod, SalesPoint } from '../../../types/admin';
import { formatPKR } from '../../../utils/formatPKR';
import { AdminCard } from '../AdminCard';

interface SalesOverviewCardProps {
  period: SalesChartPeriod;
  onPeriodChange: (period: SalesChartPeriod) => void;
  data: SalesPoint[];
}

const PERIOD_LABELS: Record<SalesChartPeriod, string> = {
  '7d': 'Last 7 Days',
  '14d': 'Last 14 Days',
  '30d': 'This Month',
};

function formatYAxisTick(value: number): string {
  if (value === 0) return '0k';
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return String(value);
}

export function SalesOverviewCard({
  period,
  onPeriodChange,
  data,
}: SalesOverviewCardProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartGeometry = useMemo(() => {
    const svgW = 580;
    const svgH = 228;
    const padLeft = 44;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    const maxAmount = Math.max(...data.map((d) => d.amount), 10000);
    const stepBase = maxAmount > 200000 ? 200000 : 20000;
    const yMax = Math.ceil(maxAmount / stepBase) * stepBase;
    const ticks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

    const points = data.map((point, index) => {
      const x =
        data.length === 1
          ? padLeft + plotW / 2
          : padLeft + (index / (data.length - 1)) * plotW;
      const y = padTop + plotH - (point.amount / yMax) * plotH;
      return { ...point, x, y };
    });

    let linePath = '';
    let areaPath = '';
    if (points.length > 0) {
      linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const ctrlX = ((prev.x + curr.x) / 2).toFixed(1);
        linePath += ` C ${ctrlX} ${prev.y.toFixed(1)}, ${ctrlX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      }
      const baselineY = padTop + plotH;
      areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`;
    }

    return {
      svgW,
      svgH,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      yMax,
      ticks,
      points,
      linePath,
      areaPath,
    };
  }, [data]);

  const activePoint =
    hoveredIdx !== null ? chartGeometry.points[hoveredIdx] : chartGeometry.points[chartGeometry.points.length - 1];

  return (
    <AdminCard padding="lg" className="h-full flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <BarChart3 className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
              Sales Overview
            </h2>
            {activePoint && (
              <p className="text-xs text-muted mt-1 tabular-nums">
                {activePoint.label}:{' '}
                <span className="font-semibold text-primary">
                  {formatPKR(activePoint.amount)}
                </span>{' '}
                · {activePoint.ordersCount} orders (demo trend)
              </p>
            )}
          </div>
        </div>

        <div className="relative">
          <label htmlFor="sales-period-select" className="sr-only">
            Sales chart timeframe
          </label>
          <select
            id="sales-period-select"
            value={period}
            onChange={(e) => {
              setHoveredIdx(null);
              onPeriodChange(e.target.value as SalesChartPeriod);
            }}
            className="appearance-none bg-cream/70 border border-border rounded-pill pl-3.5 pr-8 py-1.5 text-xs font-semibold text-ink hover:border-primary/50 focus:outline-none focus:border-primary cursor-pointer"
          >
            {(Object.keys(PERIOD_LABELS) as SalesChartPeriod[]).map((key) => (
              <option key={key} value={key}>
                {PERIOD_LABELS[key]}
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-3.5 h-3.5 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Responsive SVG Area Chart */}
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartGeometry.svgW} ${chartGeometry.svgH}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`Sales overview chart for ${PERIOD_LABELS[period]}`}
        >
          <defs>
            <linearGradient id="shahjiSalesGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d62828" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#d62828" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {chartGeometry.ticks.map((tick) => {
            const y =
              chartGeometry.padTop +
              chartGeometry.plotH -
              (tick / chartGeometry.yMax) * chartGeometry.plotH;
            return (
              <g key={tick}>
                <line
                  x1={chartGeometry.padLeft}
                  x2={chartGeometry.svgW - chartGeometry.padRight}
                  y1={y}
                  y2={y}
                  stroke="#eadfcf"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={chartGeometry.padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#78716c] text-[11px] font-medium tabular-nums"
                >
                  {formatYAxisTick(tick)}
                </text>
              </g>
            );
          })}

          {/* Vertical Subtle Guides & X-Axis Labels */}
          {chartGeometry.points.map((point, idx) => (
            <g key={point.label}>
              <line
                x1={point.x}
                x2={point.x}
                y1={chartGeometry.padTop}
                y2={chartGeometry.padTop + chartGeometry.plotH}
                stroke={hoveredIdx === idx ? '#d62828' : '#f3ece0'}
                strokeOpacity={hoveredIdx === idx ? 0.35 : 0.7}
                strokeWidth="1"
              />
              <text
                x={point.x}
                y={chartGeometry.svgH - 8}
                textAnchor="middle"
                className={`text-[11px] font-medium ${
                  hoveredIdx === idx ? 'fill-[#d62828] font-bold' : 'fill-[#78716c]'
                }`}
              >
                {point.label}
              </text>
            </g>
          ))}

          {/* Area Fill & Line */}
          {chartGeometry.areaPath && (
            <path d={chartGeometry.areaPath} fill="url(#shahjiSalesGradient)" />
          )}
          {chartGeometry.linePath && (
            <path
              d={chartGeometry.linePath}
              fill="none"
              stroke="#d62828"
              strokeWidth="2.75"
              strokeLinecap="round"
            />
          )}

          {/* Interactive Data Dots */}
          {chartGeometry.points.map((point, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={point.label}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <circle cx={point.x} cy={point.y} r="14" fill="transparent" />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={isHovered ? 6 : 4.5}
                  fill="#d62828"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </AdminCard>
  );
}
