import type { HTMLAttributes, ReactNode } from 'react';
import type { ProductBadge } from '../../types';
import { formatPKR } from '../../utils/formatPKR';
import { Badge } from './Badge';
import { AddButton } from './IconButton';
import { ImagePlaceholder } from './ImagePlaceholder';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  children: ReactNode;
}

export function Card({
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`bg-surface border border-border rounded-card shadow-card ${
        interactive
          ? 'transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card-hover'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

interface ProductCardProps {
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  imageLabel: string;
  badge?: ProductBadge;
  available?: boolean;
  onCardClick?: () => void;
  onAddClick?: () => void;
  className?: string;
}

export function ProductCard({
  name,
  description,
  price,
  originalPrice,
  imageLabel,
  badge,
  available = true,
  onCardClick,
  onAddClick,
  className = '',
}: ProductCardProps) {
  return (
    <Card
      interactive={available}
      className={`flex flex-col overflow-hidden ${!available ? 'opacity-70' : ''} ${className}`}
    >
      <div
        role={onCardClick ? 'button' : undefined}
        tabIndex={onCardClick ? 0 : undefined}
        onClick={onCardClick}
        onKeyDown={
          onCardClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onCardClick();
                }
              }
            : undefined
        }
        className={`relative p-3 pb-0 ${onCardClick ? 'cursor-pointer focus-visible:outline-none' : ''}`}
      >
        <ImagePlaceholder ratio="4/3" label={imageLabel} className="rounded-input" />
        {badge && (
          <div className="absolute top-5 left-5">
            <Badge variant={badge} />
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
        <div
          onClick={onCardClick}
          className={`space-y-1.5 ${onCardClick ? 'cursor-pointer' : ''}`}
        >
          <h3 className="font-display text-[22px] leading-[1.2] tracking-tight text-ink uppercase">
            {name}
          </h3>
          <p className="text-sm text-body line-clamp-2 leading-relaxed">{description}</p>
        </div>

        <div className="flex items-end justify-between gap-3 pt-1">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl leading-none tracking-tight text-primary tabular-nums">
              {formatPKR(price)}
            </span>
            {typeof originalPrice === 'number' && originalPrice > price && (
              <span className="text-xs text-muted line-through tabular-nums">
                {formatPKR(originalPrice)}
              </span>
            )}
          </div>

          <AddButton
            disabled={!available}
            aria-label={available ? `Add ${name}` : `${name} unavailable`}
            onClick={(e) => {
              e.stopPropagation();
              onAddClick?.();
            }}
          />
        </div>
      </div>
    </Card>
  );
}
