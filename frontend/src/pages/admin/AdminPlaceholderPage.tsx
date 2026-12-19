import { ArrowLeft, Layers } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { AdminCard, AdminLayout } from '../../components/admin';
import { ADMIN_NAV_ITEMS } from '../../data/adminDashboard';

export function AdminPlaceholderPage() {
  const { pathname } = useLocation();
  const matchedItem = ADMIN_NAV_ITEMS.find((item) => item.path === pathname);
  const title = matchedItem?.label ?? 'Admin Module';

  return (
    <AdminLayout pageTitle={title}>
      <div className="max-w-2xl mx-auto py-8">
        <AdminCard padding="lg" className="text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-primary-soft text-primary flex items-center justify-center">
            <Layers className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Admin Route Not Found
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase">
              {matchedItem ? title : 'Page Not Found'}
            </h1>
            <p className="text-sm text-body max-w-md mx-auto">
              The requested admin path could not be found. Return to the dashboard or select a section from the sidebar.
            </p>
          </div>

          <div className="pt-2">
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-pill bg-primary text-on-primary text-sm font-bold hover:bg-primary-dark transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </AdminCard>
      </div>
    </AdminLayout>
  );
}
