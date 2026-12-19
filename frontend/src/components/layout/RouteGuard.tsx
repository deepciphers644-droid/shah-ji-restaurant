import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useLocationState } from '../../hooks';

const PUBLIC_UNRESTRICTED_PATHS = new Set([
  '/location',
  '/menu',
  '/search',
  '/cart',
  '/track',
  '/track-order',
  '/about',
  '/contact',
  '/submit-complaint',
  '/faqs',
  '/privacy',
  '/terms',
  '/terms-and-privacy',
  '/cancellation-policy',
]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_UNRESTRICTED_PATHS.has(pathname)) {
    return true;
  }
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/product/') ||
    pathname.startsWith('/track/') ||
    pathname.startsWith('/track-order/') ||
    pathname.startsWith('/order-confirmed/')
  );
}

export function RouteGuard({ children }: { children: ReactNode }) {
  const { hasSavedLocation } = useLocationState();
  const { pathname } = useLocation();

  if (!hasSavedLocation && !isPublicPath(pathname)) {
    return <Navigate to="/location" replace />;
  }

  return <>{children}</>;
}
