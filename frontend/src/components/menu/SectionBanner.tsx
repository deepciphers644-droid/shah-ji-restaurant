import { OptimizedImage } from '../ui';

interface SectionBannerProps {
  name: string;
  tagline: string;
  art: string;
  headingId?: string;
  eager?: boolean;
  mirrorRight?: boolean;
}

export function SectionBanner({
  name,
  tagline,
  art,
  headingId,
  eager = false,
  mirrorRight = true,
}: SectionBannerProps) {
  const words = name.trim().split(/\s+/);
  const hasMultipleWords = words.length > 1;
  const firstWord = words[0] ?? '';
  const restWords = words.slice(1).join(' ');
  const maxWordLength = words.reduce((max, word) => Math.max(max, word.length), 0);

  let titleSizeClass =
    'text-[clamp(34px,9.2vw,52px)] sm:text-[clamp(44px,8.5vw,104px)]';
  let titleRotation = 'rotate(-2deg)';
  let isLongSingleWord = false;

  if (!hasMultipleWords) {
    if (maxWordLength >= 10) {
      titleSizeClass =
        'text-[clamp(20px,5.2vw,34px)] sm:text-[clamp(32px,5.2vw,72px)]';
      titleRotation = 'rotate(-4.5deg)';
      isLongSingleWord = true;
    } else if (maxWordLength >= 8) {
      titleSizeClass =
        'text-[clamp(24px,6.2vw,40px)] sm:text-[clamp(36px,6.2vw,82px)]';
      titleRotation = 'rotate(-4deg)';
      isLongSingleWord = true;
    } else if (maxWordLength === 7) {
      titleSizeClass =
        'text-[clamp(30px,7.6vw,46px)] sm:text-[clamp(40px,7.4vw,94px)]';
      titleRotation = 'rotate(-2.5deg)';
    }
  }

  return (
    <div className="pt-12 sm:pt-[72px] mb-6 sm:mb-10 w-full overflow-visible">
      <div className="flex flex-nowrap items-center justify-center gap-2 sm:gap-5 lg:gap-7 max-w-[1180px] mx-auto w-full px-1 sm:px-4 overflow-visible">
        {/* Left Food Art (-8deg, 100% size) */}
        <div
          aria-hidden="true"
          className="relative z-0 shrink-0 flex items-center justify-end h-[96px] sm:h-[180px] md:h-[210px] lg:h-[240px] max-w-[24vw] sm:max-w-[26vw] lg:max-w-[300px]"
        >
          <OptimizedImage
            src={art}
            alt=""
            ariaHidden
            sizes="(max-width: 639px) 24vw, 260px"
            eager={eager}
            placeholderStyle="none"
            className="h-full w-auto max-w-full flex items-center"
            imgClassName="h-full w-auto max-w-full object-contain select-none section-banner-img section-banner-img--left"
          />
        </div>

        {/* Center Sticker Title, Wavy Red Squiggle & Handwritten Tagline */}
        <div className="relative z-10 flex flex-col items-center text-center min-w-0 shrink px-1 sm:px-2">
          <h2
            id={headingId}
            className={`uppercase tracking-wide leading-[0.95] ${titleSizeClass} select-none [text-wrap:balance]`}
            style={{
              fontFamily: 'var(--font-fun)',
              transform: titleRotation,
              WebkitTextStroke: '4px var(--color-cream)',
              paintOrder: 'stroke fill',
              textShadow:
                '0 4px 0 var(--color-primary-dark), 0 10px 20px rgba(28, 25, 23, 0.18)',
            }}
          >
            {hasMultipleWords ? (
              <span className="inline-flex flex-wrap items-baseline justify-center gap-x-[0.22em]">
                <span className="text-primary whitespace-nowrap">{firstWord}</span>
                <span className="text-primary-dark whitespace-nowrap">{restWords}</span>
              </span>
            ) : (
              <span className="text-primary whitespace-nowrap">{name}</span>
            )}
          </h2>

          {/* Wavy Red Squiggle (~80px wide, 3px stroke) */}
          <svg
            viewBox="0 0 84 12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className={`w-[64px] sm:w-[80px] h-3 shrink-0 ${
              isLongSingleWord ? 'mt-3 mb-1.5 sm:mt-4 sm:mb-2' : 'my-1.5 sm:my-2'
            }`}
          >
            <path
              d="M2 7C9 2 16 2 22 7C28 12 35 12 42 7C49 2 56 2 62 7C68 12 75 12 82 7"
              stroke="var(--color-primary)"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>

          <p
            className="text-[20px] sm:text-[24px] leading-tight text-body"
            style={{
              fontFamily: 'var(--font-script)',
              transform: 'rotate(-1deg)',
            }}
          >
            {tagline}
          </p>
        </div>

        {/* Right Food Art (same image mirrored, +8deg, 85% of left size) */}
        <div
          aria-hidden="true"
          className="relative z-0 shrink-0 flex items-center justify-start h-[82px] sm:h-[153px] md:h-[178.5px] lg:h-[204px] max-w-[21vw] sm:max-w-[22vw] lg:max-w-[255px]"
        >
          <OptimizedImage
            src={art}
            alt=""
            ariaHidden
            sizes="(max-width: 639px) 22vw, 220px"
            eager={eager}
            placeholderStyle="none"
            className="h-full w-auto max-w-full flex items-center"
            imgClassName={`h-full w-auto max-w-full object-contain select-none section-banner-img section-banner-img--right ${
              mirrorRight ? '' : 'section-banner-img--no-mirror'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
