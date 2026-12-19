import { Clock, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { restaurantConfig } from '../../data/config';
import { useLocationState } from '../../hooks';

function cleanFooterValue(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const stripped = trimmed
    .replace(/\s*\((?:to be confirmed|sample|demo|placeholder)\)/gi, '')
    .trim();
  if (!stripped || /to be provided/i.test(stripped)) {
    return null;
  }
  return stripped;
}

function getValidSocialUrl(platform: string): string | null {
  const entry = restaurantConfig.socialLinks.find(
    (s) => s.label.toLowerCase() === platform.toLowerCase(),
  );
  if (!entry?.value) return null;
  const trimmed = entry.value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-5 h-5"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="w-5 h-5"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M14.2 8.2h2.6V4.5h-2.9c-3.1 0-4.8 1.9-4.8 4.8v2.2H6.5v3.7h2.6V21h3.9v-5.8h3l.5-3.7h-3.5V9.6c0-.9.4-1.4 1.2-1.4Z" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="w-5 h-5"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M16.6 5.8A4.4 4.4 0 0 1 15.2 3h-3.1v12.1a2.6 2.6 0 1 1-1.8-2.5V9.4a5.8 5.8 0 1 0 5 5.7V9.3a7.4 7.4 0 0 0 4.2 1.3V7.5a4.3 4.3 0 0 1-2.9-1.7Z" />
    </svg>
  );
}

/* ------------------------------------------------------------------
   Decorative Chalkboard Ghost Outlines & Animated Food Strip SVGs
   ------------------------------------------------------------------ */

function ChalkBackgroundLayer() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-x-0 bottom-0 h-24 sm:h-28 overflow-hidden"
    >
      {/* Chalk ghost taco (left) */}
      <svg
        viewBox="0 0 110 80"
        fill="none"
        focusable="false"
        className="absolute left-[3%] bottom-9 w-16 sm:w-20 opacity-[0.12] -rotate-12 text-[#FFF6EE]"
      >
        <path
          d="M12 46 C14 70, 96 70, 98 46 Z"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M22 44 C26 30, 42 28, 52 38 C64 26, 84 28, 88 44"
          stroke="#F6C945"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="42" cy="36" r="4" stroke="#D9232D" strokeWidth="2.5" />
        <circle cx="72" cy="35" r="4" stroke="#D9232D" strokeWidth="2.5" />
      </svg>

      {/* Chalk ghost drumstick (upper mid-left) */}
      <svg
        viewBox="0 0 90 90"
        fill="none"
        focusable="false"
        className="hidden sm:block absolute left-[24%] bottom-11 w-12 opacity-[0.12] rotate-[16deg] text-[#FFF6EE]"
      >
        <circle cx="34" cy="34" r="20" stroke="currentColor" strokeWidth="3" />
        <path
          d="M47 47 L67 67"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="71" cy="65" r="5" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="65" cy="72" r="5" stroke="currentColor" strokeWidth="2.5" />
      </svg>

      {/* Chalk ghost hot dog (mid-right) */}
      <svg
        viewBox="0 0 120 70"
        fill="none"
        focusable="false"
        className="hidden md:block absolute right-[23%] bottom-11 w-20 opacity-[0.12] -rotate-6 text-[#FFF6EE]"
      >
        <rect
          x="10"
          y="22"
          width="100"
          height="24"
          rx="12"
          stroke="currentColor"
          strokeWidth="3"
        />
        <path
          d="M20 34 Q35 28 50 34 T80 34 T102 34"
          stroke="#F6C945"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Chalk ghost burger (far right) */}
      <svg
        viewBox="0 0 110 90"
        fill="none"
        focusable="false"
        className="absolute right-[4%] bottom-9 w-16 sm:w-20 opacity-[0.12] rotate-12 text-[#FFF6EE]"
      >
        <path
          d="M16 42 C16 20, 94 20, 94 42 Z"
          stroke="currentColor"
          strokeWidth="3"
        />
        <path
          d="M14 52 H96"
          stroke="#F6C945"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect
          x="18"
          y="58"
          width="74"
          height="14"
          rx="6"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>

      {/* Static yellow 4-point stars */}
      <svg
        viewBox="0 0 24 24"
        fill="#F6C945"
        focusable="false"
        className="opacity-80 absolute left-[16%] bottom-16 w-4 h-4"
      >
        <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="#F6C945"
        focusable="false"
        className="opacity-80 absolute right-[19%] bottom-20 w-5 h-5"
      >
        <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
      </svg>

      {/* Soft chalk dots */}
      <span className="absolute left-[38%] bottom-20 w-1.5 h-1.5 rounded-full bg-[#FFF6EE]/30" />
      <span className="hidden sm:block absolute right-[6%] bottom-20 w-1.5 h-1.5 rounded-full bg-[#FFF6EE]/30" />
      <span className="absolute left-[8%] bottom-24 w-1.5 h-1.5 rounded-full bg-[#F6C945]/45" />
    </div>
  );
}

function FriesSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 112"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Fries sticks */}
      <rect x="20" y="14" width="11" height="48" rx="4" fill="#F6C945" stroke="#111111" strokeWidth="3.5" />
      <rect x="33" y="8" width="11" height="54" rx="4" fill="#FBBF24" stroke="#111111" strokeWidth="3.5" />
      <rect x="46" y="10" width="11" height="52" rx="4" fill="#F6C945" stroke="#111111" strokeWidth="3.5" />
      <rect x="59" y="16" width="11" height="46" rx="4" fill="#FBBF24" stroke="#111111" strokeWidth="3.5" />
      <rect x="70" y="22" width="10" height="40" rx="4" fill="#F6C945" stroke="#111111" strokeWidth="3.5" />
      {/* Red carton */}
      <path
        d="M14 48 L30 56 H66 L82 48 L74 110 H22 Z"
        fill="#D9232D"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* White G badge */}
      <circle cx="48" cy="82" r="14" fill="#FFF6EE" stroke="#111111" strokeWidth="3" />
      <text
        x="48"
        y="88"
        textAnchor="middle"
        fill="#D9232D"
        fontSize="18"
        fontWeight="900"
        fontFamily="var(--font-sans)"
      >
        G
      </text>
    </svg>
  );
}

function BurgerSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 124 98"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Top sesame bun */}
      <path
        d="M14 44 C14 14, 110 14, 110 44 Z"
        fill="#F6C945"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <ellipse cx="40" cy="28" rx="4" ry="2.2" fill="#FFF6EE" />
      <ellipse cx="62" cy="23" rx="4.2" ry="2.2" fill="#FFF6EE" />
      <ellipse cx="84" cy="29" rx="4" ry="2.2" fill="#FFF6EE" />
      {/* Green lettuce wave */}
      <path
        d="M10 48 Q24 41 38 49 T66 49 T94 49 T114 48 Q112 56 100 56 H24 Q12 56 10 48 Z"
        fill="#4CAF50"
        stroke="#111111"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Melted cheese slice */}
      <path
        d="M16 56 H108 L104 64 L82 62 L64 68 L44 62 L20 64 Z"
        fill="#FBBF24"
        stroke="#111111"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Beef patty */}
      <rect
        x="15"
        y="64"
        width="94"
        height="15"
        rx="7.5"
        fill="#5D331E"
        stroke="#111111"
        strokeWidth="3.6"
      />
      {/* Bottom bun */}
      <path
        d="M18 79 H106 V87 C106 93, 98 96, 88 96 H36 C26 96, 18 93, 18 87 Z"
        fill="#E5A93B"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HotDogSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 116 66"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Back bun */}
      <rect
        x="12"
        y="24"
        width="92"
        height="34"
        rx="16"
        fill="#E5A93B"
        stroke="#111111"
        strokeWidth="3.6"
      />
      {/* Sausage */}
      <rect
        x="6"
        y="18"
        width="104"
        height="18"
        rx="9"
        fill="#B93829"
        stroke="#111111"
        strokeWidth="3.6"
      />
      {/* Mustard wave */}
      <path
        d="M16 26 Q28 20 40 26 T64 26 T88 26 T102 25"
        stroke="#F6C945"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Front bun lip */}
      <path
        d="M12 37 C22 43, 94 43, 104 37 V47 C104 56, 94 60, 82 60 H34 C22 60, 12 56, 12 47 Z"
        fill="#F6C945"
        stroke="#111111"
        strokeWidth="3.6"
      />
    </svg>
  );
}

function TacoSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 108 82"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Lettuce & tomato */}
      <path
        d="M18 36 C24 22, 40 20, 50 32 C62 18, 82 20, 90 36 Z"
        fill="#4CAF50"
        stroke="#111111"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="29" r="6" fill="#D9232D" stroke="#111111" strokeWidth="2.8" />
      <circle cx="72" cy="28" r="6" fill="#D9232D" stroke="#111111" strokeWidth="2.8" />
      {/* Taco shell */}
      <path
        d="M10 36 C12 72, 96 72, 98 36 Z"
        fill="#F6C945"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path
        d="M28 46 Q54 62 80 46"
        stroke="#C58B1C"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AnimatedColaHeroSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 172"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Bent yellow straw */}
      <g>
        <path
          d="M68 58 L77 16 Q79 10 85 10 H106"
          stroke="#111111"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M68 58 L77 16 Q79 10 85 10 H106"
          stroke="#F6C945"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* 3 Ice cubes at the top */}
      <g>
        <rect
          x="26"
          y="36"
          width="22"
          height="22"
          rx="5"
          fill="#DDF2FF"
          stroke="#111111"
          strokeWidth="3.2"
        />
        <path d="M31 42 H39" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <g>
        <rect
          x="49"
          y="26"
          width="22"
          height="22"
          rx="5"
          fill="#BAE6FD"
          stroke="#111111"
          strokeWidth="3.2"
        />
        <path d="M54 32 H62" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <g>
        <rect
          x="72"
          y="38"
          width="21"
          height="21"
          rx="5"
          fill="#E0F2FE"
          stroke="#111111"
          strokeWidth="3.2"
        />
        <path d="M77 44 H84" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* Dark cola glass */}
      <path
        d="M22 50 L30 170 H90 L98 50 Z"
        fill="#3B1D10"
        stroke="#111111"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Cola top surface rim */}
      <ellipse
        cx="60"
        cy="50"
        rx="38"
        ry="5.5"
        fill="#532B19"
        stroke="#111111"
        strokeWidth="3.5"
      />
      {/* Subtle vertical glass highlight */}
      <path
        d="M32 62 L37 160"
        stroke="#FFF6EE"
        strokeOpacity="0.16"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Red COLA label band */}
      <path
        d="M25 84 H95 L93.5 112 H26.5 Z"
        fill="#D9232D"
        stroke="#111111"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <text
        x="60"
        y="104"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="17"
        fontWeight="900"
        letterSpacing="1.2"
        fontFamily="var(--font-sans)"
      >
        COLA
      </text>

      {/* 4 small fizz bubbles */}
      <circle cx="46" cy="144" r="3" fill="#F6C945" opacity="0.65" />
      <circle cx="60" cy="134" r="3.6" fill="#FFF6EE" opacity="0.55" />
      <circle cx="74" cy="148" r="2.6" fill="#F6C945" opacity="0.6" />
      <circle cx="54" cy="126" r="2.4" fill="#FFF6EE" opacity="0.5" />
    </svg>
  );
}

function PopcornSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 112"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Fluffy popcorn puffs */}
      <circle cx="34" cy="34" r="13" fill="#FFF6EE" stroke="#111111" strokeWidth="3.4" />
      <circle cx="62" cy="34" r="13" fill="#FEF3C7" stroke="#111111" strokeWidth="3.4" />
      <circle cx="48" cy="22" r="14" fill="#FFF6EE" stroke="#111111" strokeWidth="3.4" />
      <circle cx="28" cy="46" r="11" fill="#FEF3C7" stroke="#111111" strokeWidth="3.2" />
      <circle cx="68" cy="46" r="11" fill="#FFF6EE" stroke="#111111" strokeWidth="3.2" />
      <circle cx="48" cy="40" r="12" fill="#FEF3C7" stroke="#111111" strokeWidth="3.2" />

      {/* Striped red & white bucket */}
      <path
        d="M20 50 H76 L69 110 H27 Z"
        fill="#FFF6EE"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path d="M23 52 H34 L36 108 H29 Z" fill="#D9232D" />
      <path d="M43 52 H53 L52 108 H44 Z" fill="#D9232D" />
      <path d="M62 52 H73 L67 108 H60 Z" fill="#D9232D" />
      {/* Re-stroke bucket border crisply */}
      <path
        d="M20 50 H76 L69 110 H27 Z"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PizzaSliceSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 108 100"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Crust */}
      <path
        d="M14 26 Q54 12 94 26 L90 36 Q54 24 18 36 Z"
        fill="#D98A3C"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* Melted cheese triangle */}
      <path
        d="M18 36 Q54 24 90 36 L54 96 Z"
        fill="#F6C945"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      {/* Pepperoni slices */}
      <circle cx="44" cy="48" r="6.5" fill="#D9232D" stroke="#111111" strokeWidth="2.5" />
      <circle cx="64" cy="54" r="6" fill="#D9232D" stroke="#111111" strokeWidth="2.5" />
      <circle cx="52" cy="72" r="5.5" fill="#D9232D" stroke="#111111" strokeWidth="2.5" />
    </svg>
  );
}

function DrumstickSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 104 94"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Bone */}
      <path
        d="M52 50 L78 76"
        stroke="#111111"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M52 50 L78 76"
        stroke="#FFF6EE"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx="83" cy="73" r="6" fill="#FFF6EE" stroke="#111111" strokeWidth="3" />
      <circle cx="75" cy="82" r="6" fill="#FFF6EE" stroke="#111111" strokeWidth="3" />
      {/* Crispy fried chicken body */}
      <path
        d="M22 22 C36 8, 58 14, 62 34 C66 48, 54 62, 38 60 C20 58, 10 34, 22 22 Z"
        fill="#D97724"
        stroke="#111111"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path
        d="M28 28 C33 21, 44 21, 49 27"
        stroke="#F6C945"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Footer() {
  const { location } = useLocationState();

  const phoneDisplay = cleanFooterValue(restaurantConfig.phone);
  const phoneDigits = phoneDisplay ? phoneDisplay.replace(/[^\d+]/g, '') : '';
  const phoneHref = phoneDigits.replace(/\D/g, '').length >= 7 ? `tel:${phoneDigits}` : null;

  const branchAddressDisplay =
    cleanFooterValue(location?.branchAddress) ??
    ([cleanFooterValue(location?.areaName), cleanFooterValue(location?.cityName)]
      .filter(Boolean)
      .join(', ') ||
      [cleanFooterValue(restaurantConfig.city), cleanFooterValue(restaurantConfig.country)]
        .filter(Boolean)
        .join(', ')) ??
    null;

  const openingHoursDisplay = cleanFooterValue(restaurantConfig.openingHours);

  const socialItems = [
    { label: 'Instagram', icon: <InstagramIcon />, url: getValidSocialUrl('Instagram') },
    { label: 'Facebook', icon: <FacebookIcon />, url: getValidSocialUrl('Facebook') },
    { label: 'TikTok', icon: <TikTokIcon />, url: getValidSocialUrl('TikTok') },
  ];

  return (
    <footer className="relative bg-[#1A1A1A] text-[#FFF6EE] mt-12 md:mt-20 overflow-hidden border-t border-white/10">
      {/* Subtle matte chalkboard vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 20% 18%, rgba(255, 246, 238, 0.05) 0%, transparent 48%), radial-gradient(circle at 82% 72%, rgba(217, 35, 45, 0.08) 0%, transparent 52%)',
        }}
      />

      <div className="relative z-10 max-w-container mx-auto px-4 sm:px-6 pt-6 sm:pt-7">
        {/* 1. TOP CHALKBOARD HEADER AREA WITH SHA G LOGO */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 sm:pb-6 border-b border-white/10 sm:border-b-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 max-w-2xl min-w-0">
            <Link
              to="/menu"
              aria-label="Sha G Fast Food Menu"
              className="inline-flex items-center justify-center self-start sm:self-center bg-[#FFFFFF] rounded-xl px-2.5 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.28)] shrink-0 transition-transform duration-200 hover:scale-[1.03]"
            >
              <picture>
                <source
                  type="image/webp"
                  srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
                  sizes="120px"
                />
                <img
                  src="/images/sha-g-logo.png"
                  alt="Sha G Fast Food"
                  width={394}
                  height={240}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.dataset.fallbackApplied) {
                      target.dataset.fallbackApplied = 'true';
                      target.src = '/images/sha-g-logo-placeholder.svg';
                    }
                  }}
                  className="h-10 sm:h-12 w-auto object-contain block"
                />
              </picture>
            </Link>

            <div className="space-y-0.5 min-w-0">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#A8A29E] leading-tight">
                FRESH &amp; TASTY
              </p>
              <h2
                className="normal-case text-[28px] sm:text-4xl text-[#FFF6EE] leading-[1.08] tracking-normal"
                style={{ fontFamily: 'var(--font-fun)' }}
              >
                Fresh. Hot. <span className="text-[#D9232D]">Sha G.</span>
              </h2>
              <p className="text-sm text-[#C7BEB5] leading-snug">
                Your favourite fast food, one tap away.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <Link
              to="/menu"
              className="inline-flex items-center justify-center min-h-[42px] px-6 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B81C24] text-[#FFFFFF] text-sm sm:text-base font-bold shadow-[0_6px_18px_rgba(217,35,45,0.34)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C945] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1A1A]"
            >
              View menu
            </Link>
          </div>
        </div>

        {/* 2. THREE INFO COLUMNS (Stacked mobile, 2 cols small tablet, 3 cols desktop) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-7 pt-5 sm:pt-2 pb-3 sm:pb-4">
          {/* Column 1: Contact us */}
          <div className="space-y-2.5 min-w-0">
            <h3 className="font-sans text-sm sm:text-[15px] font-bold text-[#F6C945] normal-case tracking-normal">
              Contact us
            </h3>
            <ul className="space-y-2 text-sm text-[#FFF6EE]/90">
              {phoneDisplay && phoneHref && (
                <li>
                  <a
                    href={phoneHref}
                    className="inline-flex items-center gap-2 text-[#FFF6EE] hover:text-[#F6C945] transition-colors break-words"
                  >
                    <Phone className="w-4 h-4 text-[#F6C945] shrink-0" aria-hidden="true" />
                    <span>{phoneDisplay}</span>
                  </a>
                </li>
              )}

              {branchAddressDisplay && (
                <li className="flex items-start gap-2 min-w-0">
                  <MapPin className="w-4 h-4 text-[#F6C945] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed break-words">{branchAddressDisplay}</span>
                </li>
              )}

              {openingHoursDisplay && (
                <li className="flex items-start gap-2 min-w-0">
                  <Clock className="w-4 h-4 text-[#F6C945] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed break-words">{openingHoursDisplay}</span>
                </li>
              )}
            </ul>
          </div>

          {/* Column 2: Help */}
          <div className="space-y-2.5 min-w-0">
            <h3 className="font-sans text-sm sm:text-[15px] font-bold text-[#F6C945] normal-case tracking-normal">
              Help
            </h3>
            <ul className="space-y-1 text-sm">
              <li>
                <Link
                  to="/submit-complaint"
                  className="inline-flex items-center py-1 text-[#FFF6EE]/90 hover:text-[#F6C945] transition-colors underline-offset-4 hover:underline"
                >
                  Submit complaint
                </Link>
              </li>
              <li>
                <Link
                  to="/track"
                  className="inline-flex items-center py-1 text-[#FFF6EE]/90 hover:text-[#F6C945] transition-colors underline-offset-4 hover:underline"
                >
                  Track order
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="inline-flex items-center py-1 text-[#FFF6EE]/90 hover:text-[#F6C945] transition-colors underline-offset-4 hover:underline"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="inline-flex items-center py-1 text-[#FFF6EE]/90 hover:text-[#F6C945] transition-colors underline-offset-4 hover:underline"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Follow us */}
          <div className="space-y-2.5 min-w-0">
            <h3 className="font-sans text-sm sm:text-[15px] font-bold text-[#F6C945] normal-case tracking-normal">
              Follow us
            </h3>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              {socialItems.map((social) =>
                social.url ? (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[#FFFFFF] hover:text-[#F6C945] transition-all duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C945]"
                  >
                    {social.icon}
                  </a>
                ) : (
                  <Link
                    key={social.label}
                    to="/contact"
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[#FFFFFF] hover:text-[#F6C945] transition-all duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6C945]"
                  >
                    {social.icon}
                  </Link>
                ),
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3 & 4. CHALK GHOSTS, TWINKLING STARS & COMPACT ANIMATED FOOD STRIP */}
      <div className="relative pt-1 sm:pt-2 overflow-hidden">
        <ChalkBackgroundLayer />

        <div
          aria-hidden="true"
          className="relative z-10 max-w-[960px] mx-auto px-2 sm:px-6 flex items-end justify-center -space-x-2 md:space-x-1 lg:justify-between lg:space-x-0"
        >
          {/* 1. Fries with G logo (Mobile, Tablet, Desktop) */}
          <FriesSvg className="w-[50px] h-[56px] sm:w-14 sm:h-[64px] lg:w-[60px] lg:h-[68px] shrink-0 -rotate-3 translate-y-[2px]" />

          {/* 2. Burger (Mobile, Tablet, Desktop) */}
          <BurgerSvg className="w-[58px] h-[46px] sm:w-16 sm:h-[52px] lg:w-[72px] lg:h-[58px] shrink-0 rotate-2 translate-y-[2px]" />

          {/* 3. Hot dog (Desktop only) */}
          <HotDogSvg className="hidden lg:block w-[74px] h-[42px] shrink-0 -rotate-3 translate-y-[2px]" />

          {/* 4. Taco (Desktop only) */}
          <TacoSvg className="hidden lg:block w-[66px] h-[50px] shrink-0 rotate-3 translate-y-[2px]" />

          {/* 5. HERO CENTERPIECE: Animated Cola Glass (Mobile, Tablet, Desktop) */}
          <AnimatedColaHeroSvg className="w-[60px] h-[86px] sm:w-[68px] sm:h-[98px] lg:w-[76px] lg:h-[108px] shrink-0 translate-y-[2px]" />

          {/* 6. Popcorn bucket (Desktop only) */}
          <PopcornSvg className="hidden lg:block w-[58px] h-[68px] shrink-0 -rotate-2 translate-y-[2px]" />

          {/* 7. Pizza slice (Mobile, Tablet, Desktop) */}
          <PizzaSliceSvg className="w-[52px] h-[48px] sm:w-14 sm:h-[52px] lg:w-[64px] lg:h-[60px] shrink-0 rotate-[6deg] translate-y-[2px]" />

          {/* 8. Drumstick (Tablet + Desktop) */}
          <DrumstickSvg className="hidden md:block w-[58px] h-[52px] lg:w-[64px] lg:h-[58px] shrink-0 -rotate-6 translate-y-[2px]" />
        </div>
      </div>

      {/* 5. SOLID RED BOTTOM BAR */}
      <div className="relative z-20 bg-[#D9232D] text-[#FFFFFF] py-2.5 px-4 text-center">
        <p className="text-sm font-medium tracking-wide">
          &copy; 2026 Sha G Fast Food. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
