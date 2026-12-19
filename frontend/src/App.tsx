import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout, RouteGuard } from './components/layout';
import { Skeleton } from './components/ui';
import { AdminOrdersProvider } from './context/AdminOrdersContext';
import { AuthProvider, useAuth, type AuthRole } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { CatalogProvider } from './context/CatalogContext';
import { CustomerProvider } from './context/CustomerContext';
import { LocationProvider } from './context/LocationContext';
import { OrderProvider } from './context/OrderContext';
import { ToastProvider } from './context/ToastContext';
import { loadProductDetailPage } from './lib/queryClient';
import { MenuPage } from './pages/MenuPage';

const LocationPage = lazy(() =>
  import('./pages/LocationPage').then((m) => ({ default: m.LocationPage })),
);
const ProductDetailPage = lazy(() =>
  loadProductDetailPage().then((m) => ({ default: m.ProductDetailPage })),
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage })),
);
const CartPage = lazy(() =>
  import('./pages/CartPage').then((m) => ({ default: m.CartPage })),
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const OrderConfirmedPage = lazy(() =>
  import('./pages/OrderConfirmedPage').then((m) => ({ default: m.OrderConfirmedPage })),
);
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const FaqsPage = lazy(() =>
  import('./pages/FaqsPage').then((m) => ({ default: m.FaqsPage })),
);
const SubmitComplaintPage = lazy(() =>
  import('./pages/SubmitComplaintPage').then((m) => ({ default: m.SubmitComplaintPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PolicyPages').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const TermsConditionsPage = lazy(() =>
  import('./pages/PolicyPages').then((m) => ({ default: m.TermsConditionsPage })),
);
const CancellationPolicyPage = lazy(() =>
  import('./pages/PolicyPages').then((m) => ({ default: m.CancellationPolicyPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })),
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminPlaceholderPage = lazy(() =>
  import('./pages/admin/AdminPlaceholderPage').then((m) => ({
    default: m.AdminPlaceholderPage,
  })),
);
const AdminOrdersPage = lazy(() =>
  import('./pages/admin/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  })),
);
const AdminMenuPage = lazy(() =>
  import('./pages/admin/AdminMenuPage').then((m) => ({
    default: m.AdminMenuPage,
  })),
);
const AdminCategoriesPage = lazy(() =>
  import('./pages/admin/AdminCategoriesPage').then((m) => ({
    default: m.AdminCategoriesPage,
  })),
);
const AdminPromotionsPage = lazy(() =>
  import('./pages/admin/AdminPromotionsPage').then((m) => ({
    default: m.AdminPromotionsPage,
  })),
);
const AdminDeliveryPage = lazy(() =>
  import('./pages/admin/AdminDeliveryPage').then((m) => ({
    default: m.AdminDeliveryPage,
  })),
);
const AdminBranchesPage = lazy(() =>
  import('./pages/admin/AdminBranchesPage').then((m) => ({
    default: m.AdminBranchesPage,
  })),
);
const AdminCustomersPage = lazy(() =>
  import('./pages/admin/AdminCustomersPage').then((m) => ({
    default: m.AdminCustomersPage,
  })),
);
const AdminRidersPage = lazy(() =>
  import('./pages/admin/AdminRidersPage').then((m) => ({
    default: m.AdminRidersPage,
  })),
);
const AdminContentPage = lazy(() =>
  import('./pages/admin/AdminContentPage').then((m) => ({
    default: m.AdminContentPage,
  })),
);
const AdminReportsPage = lazy(() =>
  import('./pages/admin/AdminReportsPage').then((m) => ({
    default: m.AdminReportsPage,
  })),
);
const AdminStaffPage = lazy(() =>
  import('./pages/admin/AdminStaffPage').then((m) => ({
    default: m.AdminStaffPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  })),
);
const RiderAppPage = lazy(() =>
  import('./pages/rider/RiderAppPage').then((m) => ({
    default: m.RiderAppPage,
  })),
);

function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: AuthRole[];
  children: React.ReactElement;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/admin/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'RIDER' ? '/rider' : '/admin/dashboard'}
        replace
      />
    );
  }
  return children;
}

function RouteLoadingFallback() {
  return (
    <div className="min-h-[50vh] w-full max-w-container mx-auto px-4 sm:px-6 py-10 space-y-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full rounded-[20px]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <Skeleton className="h-44 rounded-[16px]" />
        <Skeleton className="h-44 rounded-[16px]" />
        <Skeleton className="h-44 rounded-[16px]" />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CatalogProvider>
            <LocationProvider>
              <CustomerProvider>
                <CartProvider>
                  <OrderProvider>
                    <AdminOrdersProvider>
                      <RouteGuard>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <Routes>
                      <Route path="/location" element={<LocationPage />} />

                      <Route path="/" element={<Navigate to="/menu" replace />} />
                      <Route
                        path="/menu"
                        element={
                          <MainLayout>
                            <MenuPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/search"
                        element={
                          <MainLayout>
                            <SearchPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/product/:id"
                        element={
                          <MainLayout>
                            <ProductDetailPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/cart"
                        element={
                          <MainLayout>
                            <CartPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/checkout"
                        element={
                          <MainLayout>
                            <CheckoutPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/checkout/review"
                        element={<Navigate to="/checkout" replace />}
                      />
                      <Route
                        path="/order-confirmed/:orderId"
                        element={
                          <MainLayout>
                            <OrderConfirmedPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/track"
                        element={
                          <MainLayout>
                            <TrackOrderPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/track/:orderId"
                        element={
                          <MainLayout>
                            <TrackOrderPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/track-order"
                        element={
                          <MainLayout>
                            <TrackOrderPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/track-order/:orderId"
                        element={
                          <MainLayout>
                            <TrackOrderPage />
                          </MainLayout>
                        }
                      />

                      {/* Public content pages */}
                      <Route
                        path="/about"
                        element={
                          <MainLayout>
                            <AboutPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/contact"
                        element={
                          <MainLayout>
                            <ContactPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/submit-complaint"
                        element={
                          <MainLayout>
                            <SubmitComplaintPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/faqs"
                        element={
                          <MainLayout>
                            <FaqsPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/privacy"
                        element={
                          <MainLayout>
                            <PrivacyPolicyPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/terms"
                        element={
                          <MainLayout>
                            <TermsConditionsPage />
                          </MainLayout>
                        }
                      />
                      <Route
                        path="/terms-and-privacy"
                        element={<Navigate to="/terms" replace />}
                      />
                      <Route
                        path="/cancellation-policy"
                        element={
                          <MainLayout>
                            <CancellationPolicyPage />
                          </MainLayout>
                        }
                      />

                      {/* Rider App Portal */}
                      <Route path="/rider/login" element={<Navigate to="/admin/login" replace />} />
                      <Route
                        path="/rider"
                        element={
                          <RequireRole allowedRoles={['RIDER']}>
                            <RiderAppPage />
                          </RequireRole>
                        }
                      />

                      {/* Admin Panel (Modules 1, 2, 3 & 4 — RBAC Protected) */}
                      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                      <Route path="/admin/login" element={<AdminLoginPage />} />
                      <Route
                        path="/admin/dashboard"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminDashboardPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/orders"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminOrdersPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/menu"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminMenuPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/categories"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminCategoriesPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/promotions"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminPromotionsPage />
                          </RequireRole>
                        }
                      />
                      <Route path="/admin/deals" element={<Navigate to="/admin/promotions" replace />} />
                      <Route
                        path="/admin/delivery"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminDeliveryPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/branches"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminBranchesPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/customers"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminCustomersPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/riders"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminRidersPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/content"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminContentPage />
                          </RequireRole>
                        }
                      />
                      <Route path="/admin/website-content" element={<Navigate to="/admin/content" replace />} />
                      <Route
                        path="/admin/reports"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminReportsPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/staff"
                        element={
                          <RequireRole allowedRoles={['ADMIN']}>
                            <AdminStaffPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/settings"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminSettingsPage />
                          </RequireRole>
                        }
                      />
                      <Route
                        path="/admin/*"
                        element={
                          <RequireRole allowedRoles={['ADMIN', 'STAFF']}>
                            <AdminPlaceholderPage />
                          </RequireRole>
                        }
                      />

                      {/* 404 */}
                      <Route
                        path="*"
                        element={
                          <MainLayout>
                            <NotFoundPage />
                          </MainLayout>
                        }
                      />
                        </Routes>
                      </Suspense>
                      </RouteGuard>
                    </AdminOrdersProvider>
                  </OrderProvider>
                </CartProvider>
              </CustomerProvider>
            </LocationProvider>
          </CatalogProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
