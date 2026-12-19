import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type TouchEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { HERO_INTERVAL_MS, heroSlides } from '../../data/heroSlides';
import { OptimizedImage } from '../ui';

interface MenuHeroSliderProps {
  onExploreClick: () => void;
}

const HERO_SIZES = '(max-width: 639px) 100vw, (max-width: 1200px) 95vw, 1152px';

export function MenuHeroSlider({ onExploreClick }: MenuHeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [firstSlideReady, setFirstSlideReady] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [failedSlides, setFailedSlides] = useState<Record<string, boolean>>({});

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const totalSlides = heroSlides.length;

  // Safety fallback so slides 2 & 3 still become available if slide 1 load event fired before hydration
  useEffect(() => {
    if (firstSlideReady) return;
    const timer = window.setTimeout(() => setFirstSlideReady(true), 1500);
    return () => window.clearTimeout(timer);
  }, [firstSlideReady]);

  // Track reduced motion preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  // Pause while browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const goToSlide = useCallback(
    (index: number) => {
      setFirstSlideReady(true);
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(normalized);
    },
    [totalSlides],
  );

  const goNext = useCallback(() => {
    setFirstSlideReady(true);
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setFirstSlideReady(true);
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const isAutoAdvancePaused =
    userPaused || hoverPaused || focusPaused || tabHidden || prefersReducedMotion;

  useEffect(() => {
    if (isAutoAdvancePaused || totalSlides <= 1) return;
    const timer = window.setInterval(() => {
      setFirstSlideReady(true);
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, HERO_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isAutoAdvancePaused, totalSlides]);

  const handleBlurCapture = (e: FocusEvent<HTMLElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (!nextFocused || !e.currentTarget.contains(nextFocused)) {
      setFocusPaused(false);
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  const handleExploreLinkClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onExploreClick();
  };

  const handleOrderNowClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('cat-hot-deals');
    if (target) {
      e.preventDefault();
      target.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    } else {
      e.preventDefault();
      onExploreClick();
    }
  };

  const nextSlideIndex = (activeIndex + 1) % totalSlides;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setFocusPaused(true)}
      onBlurCapture={handleBlurCapture}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group/hero relative w-full min-h-[430px] sm:min-h-[450px] md:h-[clamp(440px,48vw,560px)] rounded-[24px] bg-ink shadow-[0_12px_32px_rgba(28,25,23,0.18)] overflow-hidden select-none"
    >
      {/* Background Image Slides Stack */}
      <div
        aria-live={isAutoAdvancePaused ? 'polite' : 'off'}
        className="absolute inset-0"
      >
        {heroSlides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const imgFailed = Boolean(failedSlides[slide.id]);
          // Only render slide 0 initially; lazily mount slides 2 & 3 only after slide 1 is shown
          const shouldRenderSlideImage =
            idx === 0 ||
            isActive ||
            (firstSlideReady && (idx === nextSlideIndex || idx <= activeIndex + 1));

          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${totalSlides}`}
              aria-hidden={!isActive}
              className={`absolute inset-0 ${
                prefersReducedMotion
                  ? ''
                  : 'transition-opacity duration-[900ms] ease-out'
              } ${
                isActive
                  ? 'opacity-100 z-10'
                  : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {shouldRenderSlideImage && !imgFailed ? (
                <OptimizedImage
                  src={slide.image}
                  alt={slide.alt}
                  sizes={HERO_SIZES}
                  eager={idx === 0}
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  width={idx === 0 ? 1376 : 1536}
                  height={idx === 0 ? 768 : 640}
                  placeholderStyle={idx === 0 ? 'none' : 'cream-blur'}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover object-[66%_center] md:object-center"
                  onLoad={() => {
                    if (idx === 0) setFirstSlideReady(true);
                  }}
                  onError={() => {
                    if (idx === 0) setFirstSlideReady(true);
                    setFailedSlides((prev) => ({ ...prev, [slide.id]: true }));
                  }}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-full h-full"
                  style={{
                    background:
                      'radial-gradient(circle at 78% 45%, color-mix(in oklab, var(--color-warning) 28%, transparent) 0%, color-mix(in oklab, var(--color-primary) 24%, transparent) 38%, var(--color-ink) 80%)',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop & Tablet Left-to-Right Dark Gradient Scrim */}
      <div
        aria-hidden="true"
        className="hidden md:block absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.52) 38%, rgba(0,0,0,0) 70%)',
        }}
      />

      {/* Mobile Stronger Bottom-to-Top Dark Gradient Scrim */}
      <div
        aria-hidden="true"
        className="md:hidden absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.66) 52%, rgba(0,0,0,0.22) 100%)',
        }}
      />

      {/* Fixed Hero Content Overlay (Single static overlay across all slides) */}
      <div className="relative z-20 h-full min-h-[430px] sm:min-h-[450px] md:min-h-0 flex items-end md:items-center px-5 sm:px-8 md:pl-16 md:pr-12 lg:pl-20 lg:pr-14 pt-8 pb-16 md:py-12">
        <div className="max-w-[500px] space-y-3.5 sm:space-y-4">
          <div className="space-y-1.5 sm:space-y-2">
            <p className="text-[11px] sm:text-[13px] font-bold uppercase tracking-[0.2em] text-[#F6B800]">
              SHA G &middot; FAST FOOD &amp; DESI BBQ
            </p>

            <h1 className="font-display text-[38px] sm:text-[48px] md:text-[56px] lg:text-[68px] leading-[0.96] tracking-tight uppercase">
              <span className="block text-[#FFFFFF]">GOOD FOOD.</span>
              <span className="inline-block relative pb-2 text-[#F6B800]">
                GREAT MOMENTS.
                <svg
                  viewBox="0 0 260 14"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="absolute left-0 -bottom-0.5 w-full h-3 text-[#F6B800]"
                >
                  <path
                    d="M3 10.5C68 3.2 178 2.2 257 7.5"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="font-sans text-[14px] sm:text-[16px] md:text-[17px] text-white/95 leading-snug max-w-[440px] line-clamp-3 md:line-clamp-2 pt-0.5">
              From delicious fast food to traditional desi favourites, enjoy every moment at Sha G.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3.5 pt-1">
            <Link
              to="/menu"
              onClick={handleExploreLinkClick}
              className="w-full min-[350px]:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] sm:min-h-[48px] px-4 sm:px-7 py-2.5 text-[13px] sm:text-[15px] font-sans font-bold rounded-pill whitespace-nowrap shrink-0 bg-[#D9232D] text-[#FFFFFF] border border-transparent hover:bg-[#b91c25] active:bg-[#a3171f] transition-all duration-200 ease-out active:scale-[0.98] shadow-card cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800] focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              <span>Explore Our Menu</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/menu#cat-hot-deals"
              onClick={handleOrderNowClick}
              className="w-full min-[350px]:w-auto inline-flex items-center justify-center min-h-[44px] sm:min-h-[48px] px-4 sm:px-7 py-2.5 text-[13px] sm:text-[15px] font-sans font-bold rounded-pill whitespace-nowrap shrink-0 bg-black/35 text-[#FFFFFF] border border-white/80 hover:bg-black/55 hover:border-white active:bg-black/70 transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800] focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              Order Now
            </Link>
          </div>
        </div>
      </div>

      {/* Desktop Prev / Next Arrows (Above overlay, non-overlapping) */}
      <button
        type="button"
        onClick={goPrev}
        aria-label="Previous slide"
        className="hidden md:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-ink/65 hover:bg-ink/90 text-white border border-white/25 backdrop-blur-xs opacity-0 group-hover/hero:opacity-100 group-focus-within/hero:opacity-100 focus:opacity-100 transition-opacity duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800]"
      >
        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={goNext}
        aria-label="Next slide"
        className="hidden md:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-ink/65 hover:bg-ink/90 text-white border border-white/25 backdrop-blur-xs opacity-0 group-hover/hero:opacity-100 group-focus-within/hero:opacity-100 focus:opacity-100 transition-opacity duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800]"
      >
        <ChevronRight className="w-5 h-5" aria-hidden="true" />
      </button>

      {/* Bottom-Left Controls: Dots + Pause/Play Button */}
      <div className="absolute left-5 sm:left-8 md:left-16 lg:left-20 bottom-4 sm:bottom-5 z-30 flex items-center gap-2">
        <div className="flex items-center gap-1">
          {heroSlides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => goToSlide(idx)}
                className="inline-flex items-center justify-center min-w-[24px] min-h-[28px] px-0.5 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800]"
              >
                <span
                  aria-hidden="true"
                  className={`block h-2.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-7 bg-[#F6B800]'
                      : 'w-2.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setUserPaused((prev) => !prev)}
          aria-label={userPaused ? 'Play featured slides' : 'Pause featured slides'}
          aria-pressed={userPaused}
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-ink/70 hover:bg-ink/90 text-white border border-white/25 backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800]"
        >
          {userPaused ? (
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}
