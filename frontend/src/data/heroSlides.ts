export interface HeroSlide {
  id: string;
  image: string;
  alt: string;
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  subtext: string;
}

export const HERO_INTERVAL_MS = 5000;

// Placeholder copy pending client approval.
export const heroSlides: HeroSlide[] = [
  {
    id: 'slide-1',
    image: '/images/hero/hero-1-1200w.webp',
    alt: 'Sha G dining spread featuring burger, stone-oven pizza, fries, smoky BBQ skewers, and chilled cola on a dark wood table',
    eyebrow: 'SHA G FAST FOOD',
    headlineLine1: 'GOOD FOOD.',
    headlineLine2: 'GREAT MOMENTS.',
    subtext: 'From fast food favourites to desi classics, enjoy every moment at Sha G.',
  },
  {
    id: 'slide-2',
    image: '/images/hero/hero-2-1200w.webp',
    alt: 'Sizzling Sha G BBQ platter with spiced chicken tikka skewers, seekh kababs, warm naan, mint chutney, and sliced onions',
    eyebrow: 'SHA G FAST FOOD',
    headlineLine1: 'FRESH OFF',
    headlineLine2: 'THE GRILL.',
    subtext: 'Explore our BBQ range.',
  },
  {
    id: 'slide-3',
    image: '/images/hero/hero-3-1200w.webp',
    alt: 'Crispy Sha G burger combos served with golden fries, chicken nuggets, dipping sauces, and iced colas',
    eyebrow: 'SHA G FAST FOOD',
    headlineLine1: 'BIG DEALS,',
    headlineLine2: 'BIGGER FLAVOUR.',
    subtext: "Check out today's hot deals below.",
  },
];
