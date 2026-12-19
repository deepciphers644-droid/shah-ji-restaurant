import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { OptimizedImage, SectionHeading } from '../components/ui';

const KITCHEN_HIGHLIGHTS = [
  {
    num: '01.',
    title: 'Cooked Fresh to Order',
    description:
      'Burgers are seared hot off the flat-top, fries are crisped right before packing, and pizzas come straight from the oven on every ticket.',
  },
  {
    num: '02.',
    title: 'Authentic Desi Charcoal Grill',
    description:
      'Chicken tikka skewers, seekh kababs, and BBQ platters are flame-grilled for genuine smoky flavour and served with warm naan and mint chutney.',
  },
  {
    num: '03.',
    title: 'Balanced Spices & Honest Portions',
    description:
      'Toasted buns, crisp vegetables, rich marinades, and house sauces are prepared to keep taste reliable from the first bite to the last.',
  },
  {
    num: '04.',
    title: 'Dine-In Comfort & Takeaway Care',
    description:
      'Whether you settle into a booth with family or order for pick-up and delivery, every meal leaves the kitchen hot and neatly packed.',
  },
] as const;

interface ResilientPhotoProps {
  src: string;
  alt: string;
  sizes: string;
  fallbackTitle: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
}

function ResilientPhoto({
  src,
  alt,
  sizes,
  fallbackTitle,
  className = '',
  imgClassName = 'w-full h-full object-cover object-center',
  eager = false,
}: ResilientPhotoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`w-full h-full flex flex-col justify-end p-6 select-none ${className}`}
        style={{
          background:
            'linear-gradient(145deg, #1A1A1A 0%, color-mix(in oklab, #D9232D 45%, #1A1A1A) 100%)',
        }}
      >
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#F6B800]">
          Sha G Kitchen
        </span>
        <span className="font-display text-2xl text-white uppercase mt-1">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <OptimizedImage
      src={src}
      alt={alt}
      sizes={sizes}
      eager={eager}
      fetchPriority={eager ? 'high' : 'auto'}
      placeholderStyle="cream-blur"
      onError={() => setFailed(true)}
      className={className}
      imgClassName={imgClassName}
    />
  );
}

function AboutBrandLogo() {
  const [logoFailed, setLogoFailed] = useState(false);

  if (!logoFailed) {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="(max-width: 639px) 74px, 84px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Sha G Fast Food logo"
          width={394}
          height={240}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-11 sm:h-12 w-auto object-contain block"
        />
      </picture>
    );
  }

  return (
    <span className="font-display text-2xl tracking-tight uppercase text-[#1A1A1A] leading-none">
      <span className="text-[#D9232D]">Sha</span> G
    </span>
  );
}

export function AboutPage() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <div className="w-full space-y-12 sm:space-y-16 -mt-2 sm:-mt-6 md:-mt-10 -mb-2 sm:-mb-4">
      {/* 1. HERO SECTION */}
      <section
        aria-label="About Sha G"
        className="relative w-full min-h-[390px] sm:min-h-[460px] lg:min-h-[520px] rounded-[24px] bg-[#1A1A1A] overflow-hidden shadow-[0_14px_36px_rgba(26,26,26,0.18)] flex items-end md:items-center"
      >
        <div className="absolute inset-0 w-full h-full overflow-hidden">
          <ResilientPhoto
            src="/images/about/restaurant-interior-800w.webp"
            alt="Warm dining room at Sha G featuring wooden tables, cushioned leather booths, amber pendant lights, and families enjoying fresh meals"
            sizes="(max-width: 1023px) 100vw, 1200px"
            fallbackTitle="Sha G Dining Room"
            eager
            className="w-full h-full"
            imgClassName="w-full h-full object-cover object-center"
          />
        </div>

        {/* Directional dark scrim for clear WCAG AA readability */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(20,18,17,0.92) 0%, rgba(20,18,17,0.78) 46%, rgba(20,18,17,0.22) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="md:hidden absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(16,14,13,0.92) 0%, rgba(16,14,13,0.68) 54%, rgba(16,14,13,0.18) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-[660px] px-5 sm:px-10 lg:px-14 pt-20 pb-6 sm:py-12 space-y-3.5 sm:space-y-5">
          {/* Existing Sha G Logo + Unboxed Editorial Line */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
            <div className="inline-flex items-center justify-center rounded-[12px] sm:rounded-[14px] bg-[#FFF6EE] px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-sm">
              <AboutBrandLogo />
            </div>
            <span className="text-[11px] sm:text-[13px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#F6B800]">
              Desi BBQ &middot; Fast Food &middot; Dine-In
            </span>
          </div>

          <div className="space-y-2 sm:space-y-3">
            <h1 className="font-display text-[36px] sm:text-[54px] lg:text-[64px] leading-[0.96] tracking-tight text-white uppercase">
              About <span className="text-[#F6B800]">Sha G</span>
            </h1>
            <p className="font-sans text-[13.5px] sm:text-[17px] text-white/90 leading-snug sm:leading-relaxed max-w-[540px]">
              A welcoming neighbourhood kitchen and dining space serving charcoal-grilled desi
              favourites, crisp burgers, and oven-fresh pizzas—prepared fresh for the table and
              packed hot for home.
            </p>
          </div>

          <div className="pt-0.5 sm:pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link
              to="/menu"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[42px] sm:min-h-[46px] px-4 sm:px-6 py-2 sm:py-2.5 rounded-pill bg-[#D9232D] hover:bg-[#b91c25] active:bg-[#a3171f] text-white font-sans font-bold text-[13px] sm:text-[15px] transition-all duration-200 active:scale-[0.98] shadow-card whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1A1A]"
            >
              <span>Explore Our Menu</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center min-h-[42px] sm:min-h-[46px] px-4 sm:px-6 py-2 sm:py-2.5 rounded-pill bg-black/35 hover:bg-black/55 text-white border border-white/75 font-sans font-bold text-[13px] sm:text-[15px] transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1A1A]"
            >
              Visit or Contact Us
            </Link>
          </div>
        </div>
      </section>

      {/* 2. BRAND IDENTITY & STORY SECTION */}
      <section aria-label="Our kitchen and identity" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <SectionHeading
            title="Two Kitchens, One Table"
            subtitle="Where smoky charcoal BBQ meets everyday fast-food cravings."
          />

          <div className="space-y-4 text-[15px] sm:text-base text-body leading-relaxed max-w-[60ch]">
            <p>
              Great meals bring different appetites around the same table. At Sha G, we bring
              together the dishes people genuinely love sharing—tender BBQ tikka, seekh kababs,
              paratha rolls, and warm tandoori naan alongside juicy grilled burgers, crispy fried
              chicken, and stone-baked pizzas.
            </p>
            <p>
              Instead of treating fast food and desi cooking as an afterthought, each part of our
              menu gets dedicated attention on the grill, fryer, and oven. Whether you are stopping
              by for a quick bite or settling in for dinner with family and friends, the food
              arrives hot, generous, and full of flavour.
            </p>
          </div>

          <div className="pt-2 border-t border-border flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
            <span className="font-medium text-ink">Fresh-to-Order Grill</span>
            <span aria-hidden="true">&middot;</span>
            <span className="font-medium text-ink">Comfortable Family Seating</span>
            <span aria-hidden="true">&middot;</span>
            <span className="font-medium text-ink">Dine-In, Pick-Up &amp; Delivery</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <figure className="overflow-hidden rounded-[20px] border border-border bg-surface shadow-card">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <ResilientPhoto
                src="/images/about/kitchen-grill-800w.webp"
                alt="Sha G chef grilling chicken tikka skewers over charcoal heat alongside sizzling patties on a flat-top grill"
                sizes="(max-width: 1023px) 100vw, 560px"
                fallbackTitle="Open Grill & Kitchen"
                className="w-full h-full"
              />
            </div>
            <figcaption className="px-5 py-3.5 text-xs sm:text-sm text-muted bg-surface border-t border-border">
              Charcoal skewers and flat-top grills fired fresh for every order.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 3. FOOD, QUALITY & TASTE SECTION (Dark Chalkboard Accent Band) */}
      <section
        aria-label="Food quality and taste standards"
        className="rounded-[24px] bg-[#1A1A1A] text-white p-6 sm:p-10 lg:p-12 shadow-[0_12px_32px_rgba(26,26,26,0.16)]"
      >
        <div className="max-w-2xl space-y-2 mb-8 sm:mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F6B800]">
            Food &amp; Quality
          </p>
          <h2 className="font-display text-[30px] sm:text-[42px] leading-[1.06] text-white tracking-tight">
            Built Around <span className="text-[#D9232D]">Taste</span> &amp; Care
          </h2>
          <p className="text-sm sm:text-base text-white/75 leading-relaxed">
            Every burger bun, pizza crust, and charcoal skewer follows simple kitchen habits that
            make all the difference on your plate.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5">
            <div className="relative w-full h-full aspect-[4/3] lg:aspect-auto lg:min-h-[380px] rounded-[18px] overflow-hidden border border-white/10">
              <ResilientPhoto
                src="/images/about/fresh-spread-800w.webp"
                alt="Crispy chicken burger on toasted sesame bun served beside warm garlic naan, green mint chutney, crisp lettuce, and spices"
                sizes="(max-width: 1023px) 100vw, 480px"
                fallbackTitle="Fresh Ingredients & Taste"
                className="w-full h-full"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between divide-y divide-white/12">
            {KITCHEN_HIGHLIGHTS.map((item) => (
              <div
                key={item.num}
                className="py-4 first:pt-0 last:pb-0 flex items-start gap-4 sm:gap-5"
              >
                <span className="font-display text-2xl sm:text-3xl text-[#F6B800] leading-none pt-0.5 tabular-nums shrink-0">
                  {item.num}
                </span>
                <div className="space-y-1">
                  <h3 className="font-display text-xl sm:text-2xl text-white tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-white/75 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. RESTAURANT ATMOSPHERE & DINING EXPERIENCE */}
      <section aria-label="Restaurant atmosphere and dining experience" className="space-y-6 sm:space-y-8">
        <SectionHeading
          title="Warm Lighting, Easy Company"
          subtitle="A relaxed dining room built for unhurried meals, lively conversations, and shared platters."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Primary Atmosphere Seating Photo */}
          <div className="lg:col-span-7">
            <div className="relative aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[420px] rounded-[20px] overflow-hidden border border-border bg-[#1A1A1A] shadow-card">
              <ResilientPhoto
                src="/images/about/seating-dining-800w.webp"
                alt="Guests sharing a sizzling BBQ platter, burger, fries, and fresh pizza in comfortable booth seating under warm interior lights"
                sizes="(max-width: 1023px) 100vw, 660px"
                fallbackTitle="Comfortable Booth Seating"
                className="w-full h-full"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none"
              />
              <div className="absolute bottom-4 left-5 right-5 z-10 text-white">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#F6B800]">
                  Dining Room
                </p>
                <p className="text-sm sm:text-base font-medium text-white/95 mt-0.5">
                  Cushioned booths, natural wood tables, and warm amber lighting designed for group
                  dinners and casual catch-ups.
                </p>
              </div>
            </div>
          </div>

          {/* Right Atmosphere Details + Companion Platter Shot */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div className="p-6 sm:p-7 rounded-[20px] bg-surface border border-border shadow-card space-y-3">
              <h3 className="font-display text-2xl text-ink tracking-tight">
                Made For Dine-In Just As Much As Delivery
              </h3>
              <p className="text-sm sm:text-[15px] text-body leading-relaxed">
                Step inside and you notice the difference right away—warm pendant lighting over dark
                timber tables, the hum of an active open kitchen, and seating spacious enough for
                families, friends, and late-evening cravings alike.
              </p>
              <p className="text-sm sm:text-[15px] text-body leading-relaxed">
                Prefer eating at home? Order online in seconds for quick pick-up at the counter or
                doorstep delivery straight to your area.
              </p>
            </div>

            <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full rounded-[20px] overflow-hidden border border-border bg-[#1A1A1A] shadow-card">
              <ResilientPhoto
                src="/images/hero/hero-2-1200w.webp"
                alt="Sizzling Sha G BBQ platter with spiced tikka skewers, seekh kababs, warm naan, and green mint chutney"
                sizes="(max-width: 1023px) 100vw, 480px"
                fallbackTitle="Sizzling BBQ Platters"
                className="w-full h-full"
                imgClassName="w-full h-full object-cover object-[86%_center] sm:object-[88%_center] scale-[1.12] origin-[76%_55%]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. CLOSING ORDER INVITATION */}
      <section
        aria-label="Order from Sha G"
        className="rounded-[24px] p-7 sm:p-10 lg:p-12 text-white shadow-[0_14px_34px_rgba(217,35,45,0.22)] flex flex-col md:flex-row md:items-center md:justify-between gap-6"
        style={{
          background: 'linear-gradient(135deg, #D9232D 0%, #A91D1D 100%)',
        }}
      >
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F6B800]">
            Fresh From Our Kitchen
          </p>
          <h2 className="font-display text-[32px] sm:text-[42px] leading-[1.02] text-white tracking-tight">
            Ready For Your Next Meal At Sha G?
          </h2>
          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
            Explore our hot deals, charcoal BBQ platters, stone-baked pizzas, and stacked
            burgers—ordered online in just a few taps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/menu"
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-pill bg-[#FFF6EE] hover:bg-white text-[#1A1A1A] font-sans font-bold text-sm sm:text-[15px] shadow-card transition-all duration-200 active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800] focus-visible:ring-offset-2 focus-visible:ring-offset-[#A91D1D]"
          >
            <span>Browse Full Menu</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            to="/track"
            className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-pill bg-black/20 hover:bg-black/35 text-white border border-white/75 font-sans font-bold text-sm sm:text-[15px] transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B800] focus-visible:ring-offset-2 focus-visible:ring-offset-[#A91D1D]"
          >
            Track Order
          </Link>
        </div>
      </section>
    </div>
  );
}
