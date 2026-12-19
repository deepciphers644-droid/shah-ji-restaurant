import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminCard } from '../AdminCard';

export function SpecialDealSpotlightCard() {
  return (
    <AdminCard
      padding="none"
      className="h-full overflow-hidden relative flex flex-col justify-between bg-gradient-to-br from-surface via-cream to-primary-soft/60"
    >
      <div className="p-5 pb-3 flex items-start justify-between gap-3 relative z-10">
        <div className="space-y-1.5">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-pill bg-warning text-ink text-xs font-bold">
            Special Deal
          </span>
          <p className="font-display text-3xl text-ink leading-none pt-1">
            20% OFF
          </p>
          <p className="text-xs font-semibold text-body">on All Burgers</p>
        </div>

        <img
          src="/images/menu/double-smoky-burger-800w.webp"
          alt="Shah Ji Smoky Burger Deal"
          width={140}
          height={140}
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover shadow-card shrink-0"
        />
      </div>

      <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 relative z-10">
        <Link
          to="/menu"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-pill bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors shadow-sm"
        >
          <span>View Menu</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
        <span className="text-[11px] font-medium text-muted">Active Promo</span>
      </div>
    </AdminCard>
  );
}
