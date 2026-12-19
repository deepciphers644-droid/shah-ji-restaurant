import { useState } from 'react';
import { restaurantConfig } from '../../data/config';

interface AdminBrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<AdminBrandLogoProps['size']>, string> = {
  sm: 'h-10 max-w-[110px]',
  md: 'h-12 max-w-[136px]',
  lg: 'h-16 max-w-[172px]',
};

export function AdminBrandLogo({ className = '', size = 'md' }: AdminBrandLogoProps) {
  const [logoState, setLogoState] = useState<'png' | 'svg' | 'text'>('png');

  if (logoState === 'png') {
    return (
      <picture className={`inline-flex items-center shrink-0 ${className}`}>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="160px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Shah Ji Fast Food"
          width={394}
          height={240}
          decoding="async"
          onError={() => setLogoState('svg')}
          className={`${SIZE_CLASSES[size]} w-auto object-contain block drop-shadow-[0_3px_8px_rgba(28,25,23,0.12)]`}
        />
      </picture>
    );
  }

  if (logoState === 'svg') {
    return (
      <img
        src="/images/sha-g-logo-placeholder.svg"
        alt="Shah Ji Fast Food"
        width={136}
        height={48}
        decoding="async"
        onError={() => setLogoState('text')}
        className={`${SIZE_CLASSES[size]} w-auto object-contain block ${className}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex items-center font-display text-3xl tracking-tight uppercase text-ink whitespace-nowrap shrink-0 leading-none ${className}`}
    >
      <span className="text-primary mr-1">Shah</span>
      <span>Ji</span>
      <span className="sr-only">{restaurantConfig.brandName}</span>
    </span>
  );
}
