import { ArrowRight, ChevronDown, HelpCircle, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Input } from '../components/ui';

interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

interface FaqCategoryGroup {
  id: string;
  label: string;
  title: string;
  items: FaqEntry[];
}

const FAQ_CATEGORIES: readonly FaqCategoryGroup[] = [
  {
    id: 'orders-ordering',
    label: 'A. Orders & Ordering',
    title: 'Orders & Ordering',
    items: [
      {
        id: 'place-order',
        question: 'How can I place an order?',
        answer:
          'Browse the Menu, add your items to the cart, then open your cart and proceed to Checkout. Choose Delivery or Pick-Up, enter your contact details, review the order summary, and confirm. Note that orders on this storefront currently generate preview confirmations without live kitchen dispatch.',
      },
      {
        id: 'add-cart',
        question: 'How can I add products to my cart?',
        answer:
          'Click the add button on any product card for items without required choices, or click the product card to open its detail page, select your options and quantity, and press "Add to Cart".',
      },
      {
        id: 'customize-food',
        question: 'Can I customize my food order?',
        answer:
          'Yes. Products that support variations—such as size, flavour, meal choice, or optional add-ons—display their customization groups directly on the product detail page before adding to cart.',
      },
      {
        id: 'special-instructions',
        question: 'Can I add special instructions to my order?',
        answer:
          'Yes. Each product detail page has a Special Instructions box (up to 200 characters) for preparation notes, and Checkout also includes a general order note field. Requests remain subject to kitchen approval.',
      },
    ],
  },
  {
    id: 'delivery-pickup',
    label: 'B. Delivery & Pickup',
    title: 'Delivery & Pickup',
    items: [
      {
        id: 'select-location',
        question: 'How can I select my delivery location?',
        answer:
          'Click "Change Location" in the top bar (or select it on your first visit) to open the Location page. Choose Delivery, pick your city and area—or drop a pin on the map—and confirm your selection.',
      },
      {
        id: 'offer-pickup',
        question: 'Do you offer pickup?',
        answer:
          'Yes. On the Location page, switch to the Pick-Up tab, select your preferred city and branch/area, and confirm to browse the menu for pick-up.',
      },
      {
        id: 'check-availability-area',
        question: 'How can I check delivery availability in my area?',
        answer:
          'Open the Location page under Delivery to view the listed coverage areas. Current areas, fees, and estimated timings shown on the site are sample preview entries to be confirmed with the restaurant.',
      },
      {
        id: 'track-order',
        question: 'How can I track my order?',
        answer:
          'Visit the Track Order page and enter your Order Number (and phone number when searching manually) from your confirmation summary or PDF receipt to inspect the current recorded status.',
      },
    ],
  },
  {
    id: 'payments',
    label: 'C. Payments',
    title: 'Payments',
    items: [
      {
        id: 'payment-methods',
        question: 'What payment methods are available?',
        answer:
          'Checkout currently displays Cash on Delivery / Pick-Up, Card on Delivery, and Bank / Mobile Wallet Transfer as placeholder payment methods awaiting final confirmation by the restaurant.',
      },
      {
        id: 'how-payment-works',
        question: 'How does payment work?',
        answer:
          'No online card charge or automated bank transfer occurs on this storefront. Your chosen payment method is recorded with your order summary until live payment processing is enabled.',
      },
      {
        id: 'payment-fails',
        question: 'What should I do if my payment fails?',
        answer:
          'Because live online payment gateways are not currently active on this preview storefront, no electronic charges can fail here. For any payment-related assistance once live payments are connected, please contact the restaurant team via Contact Us.',
      },
    ],
  },
  {
    id: 'order-management',
    label: 'D. Order Management',
    title: 'Order Management',
    items: [
      {
        id: 'cancel-order',
        question: 'Can I cancel my order?',
        answer:
          'Self-service online order cancellation is not available on this storefront, and formal cancellation rules have not yet been published by the restaurant. Please check the Cancellation Policy page or use Contact Us once live support lines are active.',
      },
      {
        id: 'modify-order',
        question: 'Can I modify my order after placing it?',
        answer:
          'You can freely update items, options, and quantities inside your Cart drawer or Cart page before confirming Checkout. Once an order is placed, online modification is not available.',
      },
      {
        id: 'order-delayed',
        question: 'What should I do if my order is delayed?',
        answer:
          'Check your latest status on the Track Order page using your Order Number. If you still need help, submit your inquiry or complaint through the Contact Us page.',
      },
      {
        id: 'incorrect-order',
        question: 'What should I do if I receive an incorrect order?',
        answer:
          'Use the "Submit a Complaint" option on the Contact Us page (or in the header) and include your Order Number and details so the team can review it.',
      },
    ],
  },
  {
    id: 'food-menu',
    label: 'E. Food & Menu',
    title: 'Food & Menu',
    items: [
      {
        id: 'view-complete-menu',
        question: 'How can I view the complete menu?',
        answer:
          'Open the Menu page to browse all categories—including Hot Deals, Pizzas, BBQ, Burgers, Shawarma, Rolls & Wraps, Sandwiches, Fries & Sides, and Drinks—or search directly using the menu filter bar.',
      },
      {
        id: 'menu-customization-options',
        question: 'Are customization options available?',
        answer:
          'Yes. Selected items offer required or optional choices—such as pizza sizes, flavours, meal combos, or extras—directly on their product pages, with live price updates.',
      },
      {
        id: 'prices-availability',
        question: 'How can I check product prices and availability?',
        answer:
          'Every product card and product detail page displays the current listed price (including any active discount) and clearly indicates whether an item is Available or Temporarily Unavailable.',
      },
    ],
  },
];

function FaqBrandBadge() {
  const [logoFailed, setLogoFailed] = useState(false);

  if (!logoFailed) {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="80px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Sha G Fast Food logo"
          width={394}
          height={240}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-10 sm:h-11 w-auto object-contain block"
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

export function FaqsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'place-order': true,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = 'FAQs | Sha G Fast Food';
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return FAQ_CATEGORIES.filter(
      (cat) => activeCategoryId === 'all' || cat.id === activeCategoryId,
    )
      .map((cat) => {
        if (!normalizedQuery) return cat;
        const matchingItems = cat.items.filter(
          (item) =>
            item.question.toLowerCase().includes(normalizedQuery) ||
            item.answer.toLowerCase().includes(normalizedQuery) ||
            cat.title.toLowerCase().includes(normalizedQuery),
        );
        return { ...cat, items: matchingItems };
      })
      .filter((cat) => cat.items.length > 0);
  }, [activeCategoryId, normalizedQuery]);

  const totalMatches = useMemo(
    () => filteredCategories.reduce((sum, cat) => sum + cat.items.length, 0),
    [filteredCategories],
  );

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="w-full max-w-[1040px] mx-auto space-y-10 sm:space-y-12 -mt-2 sm:-mt-6 md:-mt-10 -mb-2 sm:-mb-4">
      {/* 1. HERO SECTION + SEARCH BAR */}
      <section
        aria-labelledby="faqs-hero-heading"
        className="rounded-[24px] bg-[#1A1A1A] text-white p-6 sm:p-10 lg:p-12 shadow-[0_14px_34px_rgba(26,26,26,0.16)] space-y-6"
      >
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-3.5">
            <div className="inline-flex items-center justify-center rounded-[14px] bg-[#FFF6EE] px-3 py-1.5 shadow-sm">
              <FaqBrandBadge />
            </div>
            <span className="text-xs sm:text-[13px] font-bold uppercase tracking-[0.2em] text-[#F6B800]">
              Help Center
            </span>
          </div>

          <h1
            id="faqs-hero-heading"
            className="font-display text-[38px] sm:text-[50px] lg:text-[58px] leading-[0.98] text-white uppercase tracking-tight"
          >
            Frequently Asked <span className="text-[#F6B800]">Questions</span>
          </h1>
          <p className="text-[15px] sm:text-[17px] text-white/85 leading-relaxed">
            Find answers to your questions about Sha G.
          </p>
        </div>

        {/* Search Bar */}
        <div className="max-w-xl mx-auto">
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your questions..."
            aria-label="Search your questions"
            leftIcon={<Search className="w-4 h-4 text-muted" />}
            rightSlot={
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear question search"
                  className="p-1.5 rounded-pill text-muted hover:text-ink cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : undefined
            }
          />
        </div>
      </section>

      {/* CATEGORY FILTER TABS */}
      <nav aria-label="FAQ categories" className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveCategoryId('all')}
          className={`min-h-[42px] px-4 py-2 rounded-pill text-sm font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            activeCategoryId === 'all'
              ? 'bg-[#D9232D] text-white border-[#D9232D]'
              : 'bg-surface text-ink border-border hover:border-[#D9232D]/50 hover:text-[#D9232D]'
          }`}
        >
          All Topics
        </button>
        {FAQ_CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => setActiveCategoryId(category.id)}
            className={`min-h-[42px] px-4 py-2 rounded-pill text-sm font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              activeCategoryId === category.id
                ? 'bg-[#D9232D] text-white border-[#D9232D]'
                : 'bg-surface text-ink border-border hover:border-[#D9232D]/50 hover:text-[#D9232D]'
            }`}
          >
            {category.title}
          </button>
        ))}
      </nav>

      {/* SEARCH STATUS */}
      {normalizedQuery && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-body -mt-4">
          <p>
            Found <span className="font-bold text-ink tabular-nums">{totalMatches}</span>{' '}
            {totalMatches === 1 ? 'question' : 'questions'} matching &ldquo;
            <span className="font-bold text-ink">{searchQuery.trim()}</span>&rdquo;
          </p>
          <Button variant="ghost" size="sm" onClick={() => setSearchQuery('')}>
            Clear search
          </Button>
        </div>
      )}

      {/* 2 & 3. FAQ CATEGORIES + SMOOTH ACCORDIONS */}
      {filteredCategories.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center mx-auto">
            <HelpCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl text-ink">No Matching Questions Found</h2>
            <p className="text-sm sm:text-base text-body max-w-md mx-auto">
              We couldn&apos;t find an answer matching &ldquo;{searchQuery.trim()}&rdquo;. Try a
              different keyword or clear the search filter.
            </p>
          </div>
          <div>
            <Button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategoryId('all');
              }}
            >
              Show All Questions
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-8">
          {filteredCategories.map((category) => (
            <section
              key={category.id}
              aria-labelledby={`faq-cat-${category.id}`}
              className="space-y-3.5"
            >
              <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2.5">
                <h2
                  id={`faq-cat-${category.id}`}
                  className="font-display text-2xl sm:text-3xl text-ink tracking-tight"
                >
                  {category.label}
                </h2>
                <span className="text-xs font-bold text-muted tabular-nums shrink-0">
                  {category.items.length} {category.items.length === 1 ? 'topic' : 'topics'}
                </span>
              </div>

              <div className="space-y-2.5">
                {category.items.map((item) => {
                  const isOpen = normalizedQuery ? true : Boolean(openIds[item.id]);
                  const panelId = `faq-panel-${item.id}`;
                  const buttonId = `faq-btn-${item.id}`;

                  return (
                    <Card
                      key={item.id}
                      className={`overflow-hidden transition-colors duration-150 ${
                        isOpen ? 'border-[#D9232D]/35' : ''
                      }`}
                    >
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(item.id)}
                        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-cream/55 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D9232D]"
                      >
                        <span className="font-sans font-bold text-[15px] sm:text-base text-ink leading-snug">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 shrink-0 text-[#D9232D] transition-transform duration-300 ease-out ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="px-5 pb-4 pt-1 border-t border-border/60 text-sm sm:text-[15px] text-body leading-relaxed">
                            {item.answer}
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 5. STILL NEED HELP SECTION */}
      <section
        aria-labelledby="still-have-questions-heading"
        className="rounded-[24px] p-7 sm:p-10 text-white shadow-[0_14px_34px_rgba(217,35,45,0.20)] flex flex-col md:flex-row md:items-center md:justify-between gap-6"
        style={{
          background: 'linear-gradient(135deg, #D9232D 0%, #A91D1D 100%)',
        }}
      >
        <div className="space-y-2 max-w-xl">
          <h2
            id="still-have-questions-heading"
            className="font-display text-[30px] sm:text-[38px] leading-[1.04] text-white tracking-tight"
          >
            Still Have Questions?
          </h2>
          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
            Reach out to our team directly or look up your active order status anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-pill bg-[#FFF6EE] hover:bg-white text-[#1A1A1A] font-sans font-bold text-sm sm:text-[15px] shadow-card transition-all duration-200 whitespace-nowrap"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link
            to="/track-order"
            className="inline-flex items-center justify-center min-h-[46px] px-6 py-2.5 rounded-pill bg-black/20 hover:bg-black/35 text-white border border-white/75 font-sans font-bold text-sm sm:text-[15px] transition-all duration-200 whitespace-nowrap"
          >
            Track Your Order
          </Link>
        </div>
      </section>
    </div>
  );
}
