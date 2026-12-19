import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useCart } from '../../hooks';
import { Footer } from './Footer';
import { Header } from './Header';
import { MinimalHeader } from './MinimalHeader';

const LazyCartDrawer = lazy(() =>
  import('../cart/CartDrawer').then((mod) => ({ default: mod.CartDrawer })),
);

export function MainLayout({ children }: { children: ReactNode }) {
  const { isDrawerOpen } = useCart();
  const [hasLoadedDrawer, setHasLoadedDrawer] = useState(isDrawerOpen);

  useEffect(() => {
    if (isDrawerOpen && !hasLoadedDrawer) {
      setHasLoadedDrawer(true);
    }
  }, [isDrawerOpen, hasLoadedDrawer]);

  return (
    <div className="min-h-screen flex flex-col bg-cream text-body overflow-x-clip">
      <Header />
      <main className="flex-1 w-full max-w-container mx-auto px-4 sm:px-6 py-8 sm:py-12 md:py-16 min-w-0">
        {children}
      </main>
      <Footer />
      {hasLoadedDrawer && (
        <Suspense fallback={null}>
          <LazyCartDrawer />
        </Suspense>
      )}
    </div>
  );
}

export function MinimalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-cream text-body overflow-x-clip">
      <MinimalHeader />
      <main className="flex-1 w-full max-w-container mx-auto px-4 sm:px-6 py-8 sm:py-12 md:py-16 min-w-0">
        {children}
      </main>
    </div>
  );
}
