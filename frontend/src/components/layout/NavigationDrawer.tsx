import {
  ChevronRight,
  Clock,
  FileText,
  HelpCircle,
  Info,
  Mail,
  MapPin,
  Navigation,
  Phone,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { restaurantConfig } from '../../data/config';
import { useLocationState } from '../../hooks';

const DRAWER_TRANSITION_MS = 240;

const MAIN_NAV_ITEMS = [
  { to: '/menu', label: 'Menu', icon: UtensilsCrossed, end: false },
  { to: '/about', label: 'About Us', icon: Info, end: false },
  { to: '/contact', label: 'Contact Us', icon: Mail, end: false },
  { to: '/track', label: 'Track Order', icon: Navigation, end: false },
  { to: '/faqs', label: 'FAQs', icon: HelpCircle, end: false },
] as const;

const POLICY_ITEMS = [
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms & Conditions' },
  { to: '/cancellation-policy', label: 'Cancellation / Refund Policy' },
] as const;

function cleanDrawerValue(value: string | null | undefined): string | null {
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
    (item) => item.label.toLowerCase() === platform.toLowerCase(),
  );
  if (!entry?.value) return null;
  const trimmed = entry.value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const selectors = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  return Array.from(container.querySelectorAll<HTMLElement>(selectors)).filter(
    (el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0,
  );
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
      className="w-4 h-4"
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
      className="w-4 h-4"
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
      className="w-4 h-4"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M16.6 5.8A4.4 4.4 0 0 1 15.2 3h-3.1v12.1a2.6 2.6 0 1 1-1.8-2.5V9.4a5.8 5.8 0 1 0 5 5.7V9.3a7.4 7.4 0 0 0 4.2 1.3V7.5a4.3 4.3 0 0 1-2.9-1.7Z" />
    </svg>
  );
}

function DrawerBrandLogo() {
  const [logoState, setLogoState] = useState<'png' | 'fallback' | 'text'>('png');

  if (logoState === 'png') {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="116px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Sha G Fast Food"
          width={394}
          height={240}
          loading="lazy"
          decoding="async"
          onError={() => setLogoState('fallback')}
          className="h-10 w-auto max-w-[116px] object-contain block"
        />
      </picture>
    );
  }

  if (logoState === 'fallback') {
    return (
      <img
        src="/images/sha-g-logo-placeholder.svg"
        alt="Sha G Fast Food"
        width={116}
        height={40}
        loading="lazy"
        decoding="async"
        onError={() => setLogoState('text')}
        className="h-10 w-auto max-w-[116px] object-contain block rounded-lg"
      />
    );
  }

  return (
    <span className="font-display text-2xl tracking-tight uppercase text-[#1A1A1A] leading-none">
      <span className="text-[#D9232D]">Sha</span> G
    </span>
  );
}

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenComplaint: () => void;
}

export function NavigationDrawer({
  open,
  onClose,
  onOpenComplaint,
}: NavigationDrawerProps) {
  const { pathname } = useLocation();
  const { location } = useLocationState();
  const [shouldRender, setShouldRender] = useState(open);
  const [isEntered, setIsEntered] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousOpenRef = useRef(open);
  const previousPathRef = useRef(pathname);

  const locationSummary = location
    ? location.orderType === 'pickup'
      ? location.branchName || location.areaName || 'Selected branch'
      : location.addressLabel || location.areaName || 'Selected area'
    : 'Select your location';

  const orderTypeLabel = location
    ? location.orderType === 'pickup'
      ? 'Pick-Up Location'
      : 'Delivery Location'
    : 'Location';

  const phoneDisplay = cleanDrawerValue(restaurantConfig.phone);
  const phoneDigits = phoneDisplay ? phoneDisplay.replace(/[^\d+]/g, '') : '';
  const telHref =
    phoneDigits.replace(/\D/g, '').length >= 7 ? `tel:${phoneDigits}` : null;

  const openingHoursDisplay = cleanDrawerValue(restaurantConfig.openingHours);

  const socialItems: { label: string; icon: ReactNode; url: string }[] = [
    { label: 'Instagram', icon: <InstagramIcon />, url: getValidSocialUrl('Instagram') },
    { label: 'Facebook', icon: <FacebookIcon />, url: getValidSocialUrl('Facebook') },
    { label: 'TikTok', icon: <TikTokIcon />, url: getValidSocialUrl('TikTok') },
  ].flatMap((item) => (item.url ? [{ label: item.label, icon: item.icon, url: item.url }] : []));

  // Smooth enter / exit animation lifecycle
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (open) {
      setShouldRender(true);
      if (prefersReducedMotion) {
        setIsEntered(true);
        return;
      }
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setIsEntered(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setIsEntered(false);
    if (prefersReducedMotion) {
      setShouldRender(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, DRAWER_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Close drawer automatically on route changes (e.g. browser back/forward)
  useEffect(() => {
    if (previousPathRef.current !== pathname) {
      previousPathRef.current = pathname;
      if (open) {
        onClose();
      }
    }
  }, [pathname, open, onClose]);

  const returnFocusToMenuTrigger = useCallback(() => {
    window.requestAnimationFrame(() => {
      const trigger = document.querySelector<HTMLElement>('[data-menu-trigger="true"]');
      trigger?.focus();
    });
  }, []);

  const handleCloseWithFocusReturn = useCallback(() => {
    onClose();
    returnFocusToMenuTrigger();
  }, [onClose, returnFocusToMenuTrigger]);

  // Lock body scroll, manage initial focus, Esc close, and Tab focus trap
  useEffect(() => {
    if (!open) {
      previousOpenRef.current = false;
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      if (!previousOpenRef.current) {
        closeButtonRef.current?.focus();
        previousOpenRef.current = true;
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseWithFocusReturn();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!activeEl || activeEl === first || !panelRef.current?.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!activeEl || activeEl === last || !panelRef.current?.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, handleCloseWithFocusReturn]);

  if (!shouldRender) return null;

  return (
    <div
      id="site-navigation-drawer"
      className={`fixed inset-0 z-50 flex justify-end items-stretch ${
        open ? '' : 'pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Site navigation menu"
      aria-hidden={!open || undefined}
    >
      {/* Dark blurred backdrop */}
      <div
        onClick={handleCloseWithFocusReturn}
        aria-hidden="true"
        className={`fixed inset-0 bg-[#1A1A1A]/55 backdrop-blur-[3px] transition-opacity duration-200 ease-out ${
          isEntered ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Right-aligned cream panel */}
      <div
        ref={panelRef}
        className={`relative z-10 h-full w-[calc(100vw-48px)] max-w-[360px] md:w-[380px] md:max-w-[380px] rounded-l-[24px] bg-[#FFF6EE] border-l border-[#F0D9C8] shadow-[0_16px_42px_rgba(26,26,26,0.22)] flex flex-col overflow-hidden transition-transform duration-200 ease-brand ${
          isEntered ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* 1. HEADER OF DRAWER */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#FFF6EE] border-b border-[#F0D9C8] shrink-0">
          <Link
            to="/menu"
            onClick={onClose}
            aria-label="Sha G Menu"
            className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF6EE]"
          >
            <DrawerBrandLogo />
          </Link>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleCloseWithFocusReturn}
            aria-label="Close navigation menu"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FFF6EE] border border-[#F0D9C8] text-[#1A1A1A] hover:bg-[#F0D9C8]/50 hover:border-[#D9232D]/40 hover:text-[#D9232D] active:scale-95 transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF6EE]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* 2. MAIN NAVIGATION */}
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {MAIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `group relative min-h-[50px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[14px] text-[15px] transition-all duration-150 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FFF6EE] ${
                      isActive
                        ? 'bg-[#D9232D]/10 text-[#D9232D] font-bold'
                        : 'text-[#1A1A1A] font-semibold hover:bg-[#F0D9C8]/45 hover:text-[#D9232D]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#D9232D]"
                        />
                      )}
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-[10px] inline-flex items-center justify-center shrink-0 transition-colors duration-150 ${
                            isActive
                              ? 'bg-[#D9232D]/15 text-[#D9232D]'
                              : 'bg-[#D9232D]/10 text-[#D9232D] group-hover:bg-[#D9232D]/15'
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${
                          isActive
                            ? 'text-[#D9232D]'
                            : 'text-[#78716C]/70 group-hover:text-[#D9232D]'
                        }`}
                        aria-hidden="true"
                      />
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* 3. POLICIES SECTION */}
          <div className="pt-3 border-t border-[#F0D9C8] space-y-1.5">
            <p className="px-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#78716C]">
              POLICIES
            </p>
            <nav aria-label="Policies" className="flex flex-col gap-0.5">
              {POLICY_ITEMS.map((policy) => (
                <NavLink
                  key={policy.to}
                  to={policy.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `px-3.5 py-2 rounded-[10px] text-[13.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FFF6EE] ${
                      isActive
                        ? 'text-[#D9232D] font-bold bg-[#D9232D]/8'
                        : 'text-[#44403C] font-medium hover:text-[#D9232D] hover:bg-[#F0D9C8]/35'
                    }`
                  }
                >
                  {policy.label}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* 4. QUICK ACTION CARDS */}
          <div className="pt-4 border-t border-[#F0D9C8] space-y-2.5">
            <Link
              to="/location"
              onClick={onClose}
              className="flex items-center justify-between gap-3 p-3.5 rounded-[14px] bg-[#FFFFFF] border border-[#F0D9C8] hover:border-[#D9232D]/45 shadow-xs transition-all duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FFF6EE]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-[10px] bg-[#D9232D]/10 text-[#D9232D] group-hover:bg-[#D9232D] group-hover:text-[#FFFFFF] inline-flex items-center justify-center shrink-0 transition-colors duration-150">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#78716C]">{orderTypeLabel}</p>
                  <p className="text-sm font-bold text-[#1A1A1A] truncate">
                    {locationSummary}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#D9232D] shrink-0">
                Change
              </span>
            </Link>

            {phoneDisplay && telHref && (
              <a
                href={telHref}
                onClick={onClose}
                className="flex items-center gap-3 p-3.5 rounded-[14px] bg-[#FFFFFF]/80 border border-[#F0D9C8] hover:border-[#D9232D]/45 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
              >
                <span className="w-9 h-9 rounded-[10px] bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#78716C]">Contact us</p>
                  <p className="text-sm font-bold text-[#1A1A1A] truncate">
                    {phoneDisplay}
                  </p>
                </div>
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenComplaint();
              }}
              className="w-full flex items-center justify-between gap-3 p-3.5 rounded-[14px] bg-[#FFFFFF] border border-[#F0D9C8] hover:border-[#D9232D]/45 shadow-xs transition-all duration-150 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FFF6EE]"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1A1A1A] group-hover:text-[#D9232D] transition-colors">
                  Submit Your Complaint
                </p>
                <p className="text-xs text-[#78716C]">Share your feedback with us</p>
              </div>
              <span className="w-9 h-9 rounded-[10px] bg-[#D9232D]/10 text-[#D9232D] group-hover:bg-[#D9232D] group-hover:text-[#FFFFFF] inline-flex items-center justify-center shrink-0 transition-colors duration-150">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>

        {/* 5. FOOTER OF DRAWER */}
        <div className="px-5 py-3.5 border-t border-[#F0D9C8] bg-[#FFF6EE] shrink-0 space-y-2.5">
          {openingHoursDisplay && (
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#44403C]">
              <Clock className="w-3.5 h-3.5 text-[#D9232D] shrink-0" aria-hidden="true" />
              <span>{openingHoursDisplay}</span>
            </div>
          )}

          {socialItems.length > 0 && (
            <div className="flex items-center justify-center gap-2.5">
              {socialItems.map((social) => (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  title={social.label}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#D9232D]/10 text-[#D9232D] hover:bg-[#D9232D] hover:text-[#FFFFFF] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          )}

          <p className="text-xs text-[#78716C] text-center">
            &copy; 2026 Sha G Fast Food
          </p>
        </div>
      </div>
    </div>
  );
}
