import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import type { Product } from '../../types';
import { Button } from '../ui';
import { MenuProductCard } from './MenuProductCard';

const INITIAL_HOT_DEALS_COUNT = 8;
const HEIGHT_TRANSITION_MS = 380;

interface HotDealsGridProps {
  items: Product[];
}

export function HotDealsGrid({ items }: HotDealsGridProps) {
  const [expanded, setExpanded] = useState(false);
  const [showAllInDom, setShowAllInDom] = useState(false);
  const [isCollapsing, setIsCollapsing] = useState(false);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const pendingExpandRef = useRef(false);
  const cleanupTransitionRef = useRef<(() => void) | null>(null);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  const itemsKey = useMemo(() => items.map((item) => item.id).join(','), [items]);
  const prevItemsKeyRef = useRef(itemsKey);

  const hasMore = items.length > INITIAL_HOT_DEALS_COUNT;

  const clearActiveTransition = useCallback(() => {
    cleanupTransitionRef.current?.();
    cleanupTransitionRef.current = null;
  }, []);

  const resetWrapperStyles = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    wrapper.style.height = '';
    wrapper.style.overflow = '';
    wrapper.style.transition = '';
  }, []);

  useEffect(() => {
    if (prevItemsKeyRef.current === itemsKey) return;
    prevItemsKeyRef.current = itemsKey;
    clearActiveTransition();
    pendingExpandRef.current = false;
    setIsCollapsing(false);
    setShowAllInDom(expandedRef.current);
    resetWrapperStyles();
  }, [itemsKey, clearActiveTransition, resetWrapperStyles]);

  useEffect(() => clearActiveTransition, [clearActiveTransition]);

  const scheduleTransitionFinish = useCallback(
    (onDone: () => void) => {
      const wrapper = wrapperRef.current;
      if (!wrapper) {
        onDone();
        return;
      }

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        wrapper.removeEventListener('transitionend', handleTransitionEnd);
        window.clearTimeout(fallbackTimer);
        cleanupTransitionRef.current = null;
        onDone();
      };

      const handleTransitionEnd = (event: TransitionEvent) => {
        if (event.target === wrapper && event.propertyName === 'height') {
          finish();
        }
      };

      wrapper.addEventListener('transitionend', handleTransitionEnd);
      const fallbackTimer = window.setTimeout(finish, HEIGHT_TRANSITION_MS + 80);

      cleanupTransitionRef.current = () => {
        if (finished) return;
        finished = true;
        wrapper.removeEventListener('transitionend', handleTransitionEnd);
        window.clearTimeout(fallbackTimer);
      };
    },
    [],
  );

  useLayoutEffect(() => {
    if (!pendingExpandRef.current) return;
    pendingExpandRef.current = false;

    const wrapper = wrapperRef.current;
    const grid = gridRef.current;
    if (!wrapper || !grid) return;

    const nextHeight = grid.offsetHeight;
    void wrapper.offsetHeight;
    wrapper.style.transition = `height ${HEIGHT_TRANSITION_MS}ms var(--ease-out)`;
    wrapper.style.height = `${nextHeight}px`;

    scheduleTransitionFinish(() => {
      resetWrapperStyles();
      buttonRef.current?.focus({ preventScroll: true });
    });
  }, [showAllInDom, scheduleTransitionFinish, resetWrapperStyles]);

  const handleToggle = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    clearActiveTransition();

    if (!expanded) {
      if (prefersReducedMotion || !wrapperRef.current) {
        setExpanded(true);
        setShowAllInDom(true);
        requestAnimationFrame(() => {
          buttonRef.current?.focus({ preventScroll: true });
        });
        return;
      }

      const wrapper = wrapperRef.current;
      const prevHeight = wrapper.offsetHeight;
      wrapper.style.transition = 'none';
      wrapper.style.height = `${prevHeight}px`;
      wrapper.style.overflow = 'hidden';

      setIsCollapsing(false);
      pendingExpandRef.current = true;
      setExpanded(true);
      setShowAllInDom(true);
      return;
    }

    if (prefersReducedMotion || !wrapperRef.current || !gridRef.current) {
      setExpanded(false);
      setIsCollapsing(false);
      setShowAllInDom(false);
      resetWrapperStyles();
      requestAnimationFrame(() => {
        buttonRef.current?.focus({ preventScroll: true });
      });
      return;
    }

    const wrapper = wrapperRef.current;
    const grid = gridRef.current;
    const prevHeight = wrapper.offsetHeight;

    const firstEight = Array.from(grid.children).slice(
      0,
      INITIAL_HOT_DEALS_COUNT,
    ) as HTMLElement[];
    const targetHeight = firstEight.reduce(
      (maxBottom, child) => Math.max(maxBottom, child.offsetTop + child.offsetHeight),
      0,
    );

    wrapper.style.transition = 'none';
    wrapper.style.height = `${prevHeight}px`;
    wrapper.style.overflow = 'hidden';
    void wrapper.offsetHeight;

    setExpanded(false);
    setIsCollapsing(true);
    setShowAllInDom(true);

    wrapper.style.transition = `height ${HEIGHT_TRANSITION_MS}ms var(--ease-out)`;
    wrapper.style.height = `${targetHeight}px`;

    scheduleTransitionFinish(() => {
      setShowAllInDom(false);
      setIsCollapsing(false);
      resetWrapperStyles();
      requestAnimationFrame(() => {
        const btn = buttonRef.current;
        if (!btn) return;
        btn.focus({ preventScroll: true });
        const rect = btn.getBoundingClientRect();
        if (rect.top < 140 || rect.bottom > window.innerHeight) {
          btn.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
    });
  };

  const visibleItems =
    hasMore && !showAllInDom ? items.slice(0, INITIAL_HOT_DEALS_COUNT) : items;

  return (
    <div>
      <div ref={wrapperRef}>
        <div
          id="hot-deals-grid"
          ref={gridRef}
          className="relative grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6"
        >
          {visibleItems.map((product, index) => {
            const isExtraDuringCollapse =
              isCollapsing && index >= INITIAL_HOT_DEALS_COUNT;

            return (
              <MenuProductCard
                key={product.id}
                product={product}
                className={
                  isExtraDuringCollapse
                    ? 'opacity-0 pointer-events-none transition-opacity duration-200'
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>

      {hasMore && (
        <div className="mt-6 sm:mt-8 flex justify-center">
          <Button
            ref={buttonRef}
            variant="secondary"
            aria-expanded={expanded}
            aria-controls="hot-deals-grid"
            onClick={handleToggle}
            rightIcon={
              <ArrowDown
                className={`w-4 h-4 transition-transform duration-300 ease-out ${
                  expanded ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            }
          >
            {expanded ? 'Show fewer deals' : `View all ${items.length} deals`}
          </Button>
        </div>
      )}
    </div>
  );
}
