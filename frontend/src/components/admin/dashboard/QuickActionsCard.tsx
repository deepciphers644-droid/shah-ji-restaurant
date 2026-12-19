import { BarChart3, PlusCircle, Tag, UtensilsCrossed, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminCard } from '../AdminCard';

const QUICK_ACTION_ITEMS = [
  {
    id: 'add-item',
    label: 'Add New Item',
    to: '/admin/menu',
    icon: PlusCircle,
  },
  {
    id: 'manage-deals',
    label: 'Manage Deals',
    to: '/admin/promotions',
    icon: Tag,
  },
  {
    id: 'update-menu',
    label: 'Update Menu',
    to: '/admin/menu',
    icon: UtensilsCrossed,
  },
  {
    id: 'view-reports',
    label: 'View Reports',
    to: '/admin/reports',
    icon: BarChart3,
  },
] as const;

export function QuickActionsCard() {
  return (
    <AdminCard padding="lg" className="h-full flex flex-col justify-between gap-4">
      <div className="flex items-center gap-3">
        <span
          className="w-9 h-9 rounded-full bg-amber-50 text-warning inline-flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <Zap className="w-4 h-4 fill-warning" />
        </span>
        <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
          Quick Actions
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 flex-1">
        {QUICK_ACTION_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              to={item.to}
              className="group flex flex-col items-center justify-center text-center gap-2.5 p-4 rounded-card bg-cream/60 border border-border hover:bg-primary-soft/50 hover:border-primary/40 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="w-10 h-10 rounded-full bg-surface border border-border text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary transition-colors">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs sm:text-sm font-bold text-ink group-hover:text-primary transition-colors">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </AdminCard>
  );
}
