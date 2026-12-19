import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="max-w-xl mx-auto py-8 text-center space-y-5">
      <p className="text-sm font-bold text-primary">404</p>
      <h1 className="font-display text-ink">Page not found</h1>
      <p className="text-base text-body">
        The page you are looking for does not exist or may have moved.
      </p>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/menu"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-bold rounded-pill bg-primary text-on-primary hover:bg-primary-dark transition-all duration-200 ease-out active:scale-[0.98] whitespace-nowrap"
        >
          Back to Menu
        </Link>
      </div>
    </section>
  );
}
