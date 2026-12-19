import type { ReactNode } from 'react';
import type { ProductBadge } from '../../types';

export type BadgeVariant = 'best-seller' | 'popular' | 'new' | 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children?: ReactNode;
  className?: string;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  'best-seller': 'bg-primary text-on-primary',
  popular: 'bg-primary-soft text-primary-dark border border-primary/20',
  new: 'bg-ink text-on-primary',
  success: 'bg-cream text-success border border-success/30',
  warning: 'bg-warning text-ink',
  danger: 'bg-primary-soft text-danger border border-danger/30',
  neutral: 'bg-cream text-body border border-border',
};

const PRODUCT_BADGE_LABELS: Record<ProductBadge, string> = {
  'best-seller': 'Best Seller',
  popular: 'Popular',
  new: 'New',
};

export function Badge({
  variant = 'neutral',
  children,
  className = '',
}: BadgeProps) {
  const defaultLabel =
    variant === 'best-seller' || variant === 'popular' || variant === 'new'
      ? PRODUCT_BADGE_LABELS[variant]
      : null;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-pill text-xs font-bold leading-5 whitespace-nowrap shrink-0 ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children ?? defaultLabel}
    </span>
  );
}
