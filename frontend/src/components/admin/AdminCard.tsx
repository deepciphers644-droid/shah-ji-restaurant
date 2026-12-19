import type { HTMLAttributes, ReactNode } from 'react';

interface AdminCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_CLASSES: Record<NonNullable<AdminCardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-5 sm:p-6',
};

export function AdminCard({
  children,
  padding = 'md',
  className = '',
  ...props
}: AdminCardProps) {
  return (
    <div
      className={`bg-surface border border-border rounded-card shadow-card ${PADDING_CLASSES[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
