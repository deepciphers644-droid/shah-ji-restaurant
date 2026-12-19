import { useState, type SVGProps } from 'react';
import { OptimizedImage } from '../ui';

const LOCATION_BG_IMAGE = '/images/location/location-bg-1200w.webp';

/**
 * Centered Sha G logo on a cream rounded badge inside the red card header.
 */
export function ShaGHeaderLogo({ className = '' }: { className?: string }) {
  const [logoSrc, setLogoSrc] = useState<'png' | 'svg' | 'text'>('png');

  return (
    <span
      className={`inline-flex items-center justify-center bg-cream rounded-[16px] px-4 py-1.5 shadow-card select-none ${className}`}
    >
      {logoSrc === 'png' && (
        <picture>
          <source
            type="image/webp"
            srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
            sizes="150px"
          />
          <img
            src="/images/sha-g-logo.png"
            alt="Sha G Fast Food"
            width={394}
            height={240}
            decoding="async"
            onError={() => setLogoSrc('svg')}
            className="h-11 sm:h-12 w-auto max-w-[150px] object-contain block"
          />
        </picture>
      )}
      {logoSrc === 'svg' && (
        <img
          src="/images/sha-g-logo-placeholder.svg"
          alt="Sha G Fast Food"
          width={150}
          height={48}
          decoding="async"
          onError={() => setLogoSrc('text')}
          className="h-8 w-auto max-w-[150px] object-contain block"
        />
      )}
      {logoSrc === 'text' && (
        <span className="font-display text-2xl tracking-tight leading-none text-ink uppercase">
          Sha <span className="text-primary">G</span>
        </span>
      )}
    </span>
  );
}

export function CityLandmarkIcon({
  cityId,
  className = '',
}: {
  cityId: string;
  className?: string;
}) {
  const props: SVGProps<SVGSVGElement> = {
    viewBox: '0 0 48 48',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className: `w-6 h-6 shrink-0 ${className}`,
    'aria-hidden': true,
  };

  if (cityId === 'city-karachi') {
    return (
      <svg {...props}>
        <path
          d="M12 24C12 15.5 17.4 10 24 10C30.6 10 36 15.5 36 24"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path d="M24 6V10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <path
          d="M10 24H38V37H10V24Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M19 37V28.5C19 26 21.2 24.5 24 24.5C26.8 24.5 29 26 29 28.5V37"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path d="M6 40H42M8 37H40" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    );
  }

  if (cityId === 'city-lahore') {
    return (
      <svg {...props}>
        <path
          d="M24 5L26.5 14L28.5 32H19.5L21.5 14L24 5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M20.5 18H27.5M20 24H28" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M15 32H33L36 37H12L15 32Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M9 40H39" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    );
  }

  if (cityId === 'city-islamabad') {
    return (
      <svg {...props}>
        <path
          d="M12 36L24 15L36 36H12Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M10 36V15M38 36V15M15 36V21M33 36V21"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M7 39H41" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg {...props}>
      <path d="M24 5V9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path
        d="M21 15L24 9L27 15H21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="20" y="15" width="8" height="10" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="24" cy="20" r="2" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M18 25H30L32 37H16L18 25Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M11 40H37" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function LocationStageBackdrop() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0 bg-ink"
      aria-hidden="true"
    >
      {!imgFailed ? (
        <OptimizedImage
          src={LOCATION_BG_IMAGE}
          alt=""
          ariaHidden
          sizes="100vw"
          eager
          fetchPriority="high"
          placeholderStyle="cream-blur"
          onError={() => setImgFailed(true)}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover object-center"
        />
      ) : (
        <div
          className="w-full h-full"
          style={{
            background:
              'radial-gradient(ellipse 90% 34% at 50% 100%, color-mix(in oklab, var(--color-warning) 28%, transparent) 0%, color-mix(in oklab, var(--color-primary) 18%, transparent) 40%, transparent 75%)',
          }}
        />
      )}

      {/* Mobile dark overlay for contrast and hiding side artwork behind sheet */}
      <div className="md:hidden absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/75 to-ink/95" />
    </div>
  );
}
