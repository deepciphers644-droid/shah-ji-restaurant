import { restaurantConfig } from '../../data/config';

interface LogoProps {
  className?: string;
}

/*
 * Placeholder wordmark for "Sha G".
 * Replace with the official Sha G logo asset once brand guidelines arrive.
 */
export function Logo({ className = '' }: LogoProps) {
  const parts = restaurantConfig.brandName.split(' ');
  const first = parts[0] ?? 'Sha';
  const rest = parts.slice(1).join(' ');

  return (
    <span
      className={`inline-flex items-center font-display text-3xl tracking-tight uppercase text-ink whitespace-nowrap shrink-0 leading-none ${className}`}
    >
      <span className="text-primary mr-1">{first}</span>
      {rest && <span>{rest}</span>}
    </span>
  );
}
