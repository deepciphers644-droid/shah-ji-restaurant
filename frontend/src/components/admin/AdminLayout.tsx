import {
  BarChart3,
  Bell,
  Bike,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileEdit,
  Grid2X2,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  INITIAL_ADMIN_NOTIFICATIONS,
} from '../../data/adminDashboard';
import { useAdminOrders } from '../../context/AdminOrdersContext';
import { useAuth } from '../../context/AuthContext';
import type {
  AdminNavGroupKey,
  AdminNavItem,
  AdminNotification,
} from '../../types/admin';
import { AdminBrandLogo } from './AdminBrandLogo';

interface AdminLayoutProps {
  pageTitle: string;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  children: ReactNode;
}

const NAV_ICON_MAP: Record<string, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  orders: ShoppingBag,
  delivery: Truck,
  riders: Bike,
  menu: UtensilsCrossed,
  categories: Grid2X2,
  deals: Tag,
  branches: Store,
  customers: Users,
  'website-content': FileEdit,
  reports: BarChart3,
  staff: ShieldCheck,
  settings: Settings,
};

const GROUP_META: Record<
  AdminNavGroupKey,
  { subtitle: string; accentClass: string }
> = {
  OVERVIEW: {
    subtitle: 'Daily snapshot',
    accentClass: 'bg-primary',
  },
  'ORDER OPERATIONS': {
    subtitle: 'Orders & dispatch',
    accentClass: 'bg-warning',
  },
  CATALOG: {
    subtitle: 'Menu & offers',
    accentClass: 'bg-primary',
  },
  BUSINESS: {
    subtitle: 'Stores & guests',
    accentClass: 'bg-success',
  },
  WEBSITE: {
    subtitle: 'Storefront media',
    accentClass: 'bg-warning',
  },
  INSIGHTS: {
    subtitle: 'Performance',
    accentClass: 'bg-primary',
  },
  SYSTEM: {
    subtitle: 'Team & workspace',
    accentClass: 'bg-ink',
  },
};

function SidebarNavContent({
  onItemNavigate,
  collapsed = false,
}: {
  onItemNavigate?: () => void;
  collapsed?: boolean;
}) {
  const { pathname } = useLocation();
  const { newOrdersCount } = useAdminOrders();

  return (
    <div className="flex flex-col h-full bg-[#FFF9F1]">
      {/* Brand header */}
      <div
        className={`flex items-center ${
          collapsed ? 'justify-center px-3' : 'justify-between px-4'
        } py-4 bg-surface border-b border-border/90 shrink-0`}
      >
        <Link
          to="/admin/dashboard"
          onClick={onItemNavigate}
          className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
          aria-label="Shah Ji Admin Dashboard"
        >
          <AdminBrandLogo size={collapsed ? 'sm' : 'md'} />
        </Link>

        {!collapsed && (
          <span className="px-2.5 py-0.5 rounded-pill bg-primary-soft border border-primary/20 text-[10px] font-bold uppercase tracking-wider text-primary">
            Admin
          </span>
        )}
      </div>

      {/* Grouped Navigation Sections */}
      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 overflow-y-auto px-3 py-3.5 space-y-3"
      >
        {ADMIN_NAV_GROUPS.map((group) => {
          const items = ADMIN_NAV_ITEMS.filter((item) => item.group === group);
          if (items.length === 0) return null;
          const meta = GROUP_META[group];

          return (
            <section
              key={group}
              aria-label={group}
              className={`rounded-2xl bg-surface border border-border/90 shadow-[0_2px_10px_rgba(28,25,23,0.04)] ${
                collapsed ? 'p-1.5' : 'p-2.5'
              }`}
            >
              {!collapsed && (
                <div className="flex items-center justify-between gap-2 px-2 pb-2 mb-1.5 border-b border-border/70">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-1.5 h-3.5 rounded-full shrink-0 ${meta.accentClass}`}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-ink truncate">
                      {group}
                    </span>
                  </div>
                  <span className="text-[10px] font-medium text-muted whitespace-nowrap shrink-0">
                    {meta.subtitle}
                  </span>
                </div>
              )}

              <ul className="space-y-1.5">
                {items.map((item: AdminNavItem) => {
                  const Icon = NAV_ICON_MAP[item.id] ?? LayoutDashboard;
                  const isActive = pathname === item.path;

                  return (
                    <li key={item.id}>
                      <NavLink
                        to={item.path}
                        onClick={onItemNavigate}
                        title={collapsed ? item.label : undefined}
                        className={`group flex items-center ${
                          collapsed
                            ? 'justify-center p-2'
                            : 'justify-between px-2.5 py-2'
                        } rounded-xl border text-[13.5px] font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isActive
                            ? 'bg-primary text-on-primary border-primary shadow-[0_6px_16px_rgba(214,40,40,0.24)]'
                            : 'bg-cream/55 text-ink border-border/75 hover:bg-primary-soft/65 hover:border-primary/35 hover:text-primary'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors duration-150 ${
                              isActive
                                ? 'bg-white/20 text-on-primary'
                                : 'bg-surface border border-border/80 text-primary group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary'
                            }`}
                          >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </span>
                          {!collapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>

                        {!collapsed && (
                          <span className="flex items-center gap-1.5 shrink-0 ml-1.5">
                            {(() => {
                              const badge =
                                item.id === 'orders' ? newOrdersCount : item.badgeCount;
                              if (typeof badge !== 'number' || badge <= 0) return null;
                              return (
                                <span
                                  className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-pill text-[11px] font-bold tabular-nums ${
                                    isActive
                                      ? 'bg-warning text-ink'
                                      : 'bg-primary text-on-primary'
                                  }`}
                                >
                                  {badge}
                                </span>
                              );
                            })()}
                            <ChevronRight
                              className={`w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 ${
                                isActive
                                  ? 'text-white/90'
                                  : 'text-muted/70 group-hover:text-primary'
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </nav>

      {/* Storefront Preview Card at Sidebar Bottom */}
      {!collapsed && (
        <div className="p-3 pt-1 shrink-0">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-dark text-on-primary p-3.5 shadow-card">
            <div className="flex items-center gap-3 relative z-10">
              <img
                src="/images/menu/patty-burger-combo-400w.webp"
                alt="Shah Ji Kitchen"
                width={56}
                height={56}
                className="w-12 h-12 rounded-xl object-cover border border-white/25 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-warning">
                  Shah Ji Storefront
                </p>
                <p className="text-xs text-white/90 truncate mt-0.5">
                  Preview customer website
                </p>
                <Link
                  to="/menu"
                  onClick={onItemNavigate}
                  className="inline-flex items-center gap-1 mt-1.5 text-xs font-bold text-white hover:underline"
                >
                  <span>Open Website</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminLayout({
  pageTitle,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search orders, menu items, or jump to a section...',
  children,
}: AdminLayoutProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [internalSearch, setInternalSearch] = useState('');
  const [notifications, setNotifications] = useState<AdminNotification[]>(
    INITIAL_ADMIN_NOTIFICATIONS,
  );

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const quickJumpRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const activeSearchValue = onSearchChange ? (searchQuery ?? '') : internalSearch;

  const quickJumpMatches = useMemo(() => {
    if (onSearchChange) return [];
    const q = internalSearch.trim().toLowerCase();
    if (!q) return ADMIN_NAV_ITEMS.slice(0, 6);
    return ADMIN_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [onSearchChange, internalSearch]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (quickJumpRef.current && !quickJumpRef.current.contains(target)) {
        setQuickJumpOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
        setQuickJumpOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleLogout = () => {
    setProfileOpen(false);
    void logout().finally(() => {
      navigate('/admin/login', { replace: true });
    });
  };

  const handleSearchInputChange = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setInternalSearch(val);
      setQuickJumpOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-cream text-body flex">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#FFF9F1] border-r border-border transition-all duration-200 ease-out sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[86px]' : 'w-[280px]'
        }`}
      >
        <SidebarNavContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] bg-[#FFF9F1] border-r border-border h-full flex flex-col shadow-card-hover [animation:drawer-slide-left_200ms_var(--ease-out)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3 z-20 w-10 h-10 rounded-full inline-flex items-center justify-center text-body hover:bg-cream hover:text-primary cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarNavContent onItemNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-border px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-3 sm:gap-5">
          {/* Left: Sidebar Toggle + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation drawer"
              className="lg:hidden w-10 h-10 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center hover:bg-primary hover:text-on-primary transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex w-10 h-10 rounded-full bg-primary-soft text-primary items-center justify-center hover:bg-primary hover:text-on-primary transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-pill bg-cream border border-border/80 text-xs sm:text-sm min-w-0"
            >
              <Link
                to="/admin/dashboard"
                className="text-muted hover:text-primary transition-colors inline-flex items-center shrink-0"
                aria-label="Admin Home"
              >
                <Home className="w-4 h-4" />
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
              <span className="font-semibold text-ink truncate">{pageTitle}</span>
            </nav>
          </div>

          {/* Center: Global Search (Live page filter or quick section jump) */}
          <div className="hidden md:flex flex-1 max-w-md mx-2 relative" ref={quickJumpRef}>
            <div className="relative w-full">
              <Search
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={activeSearchValue}
                onFocus={() => {
                  if (!onSearchChange) setQuickJumpOpen(true);
                }}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder={
                  onSearchChange ? searchPlaceholder : 'Jump to admin section...'
                }
                aria-label={
                  onSearchChange ? searchPlaceholder : 'Jump to admin section'
                }
                className="w-full h-10 bg-cream/70 border border-border rounded-pill pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:outline-none focus:bg-surface focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            {!onSearchChange && quickJumpOpen && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-surface border border-border rounded-card shadow-card-hover overflow-hidden z-40 py-1.5">
                <p className="px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted">
                  Quick Navigation
                </p>
                {quickJumpMatches.length === 0 ? (
                  <p className="px-3.5 py-2.5 text-xs text-muted">
                    No matching admin sections found.
                  </p>
                ) : (
                  quickJumpMatches.map((item) => {
                    const Icon = NAV_ICON_MAP[item.id] ?? LayoutDashboard;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setQuickJumpOpen(false);
                          setInternalSearch('');
                          navigate(item.path);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm text-ink hover:bg-cream hover:text-primary transition-colors cursor-pointer text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                          <span className="font-medium">{item.label}</span>
                        </span>
                        <span className="text-[11px] text-muted">{item.group}</span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Right: Notifications + Admin Profile Dropdown */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={notificationsOpen}
                className="relative w-10 h-10 rounded-full bg-cream border border-border inline-flex items-center justify-center text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-pill bg-primary text-on-primary text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-card shadow-card-hover overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="text-sm font-bold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-border/70 max-h-72 overflow-y-auto">
                    {notifications.map((notif) => (
                      <div
                        key={notif.id}
                        className={`px-4 py-3 text-left transition-colors ${
                          notif.unread ? 'bg-primary-soft/35' : 'bg-surface'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-ink">{notif.title}</p>
                          <span className="text-[11px] text-muted whitespace-nowrap">
                            {notif.timeAgo}
                          </span>
                        </div>
                        <p className="text-xs text-body mt-0.5 leading-relaxed">
                          {notif.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileOpen}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-pill border border-border bg-cream/60 hover:border-primary/50 transition-colors cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="hidden sm:flex flex-col items-start text-left leading-tight">
                  <span className="text-xs font-bold text-ink">{user?.name || 'Admin'}</span>
                  <span className="text-[11px] text-muted">{user?.role || 'ADMIN'}</span>
                </span>
                <ChevronDown className="w-4 h-4 text-muted hidden sm:block" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-card shadow-card-hover overflow-hidden z-40 py-1.5">
                  <div className="px-4 py-2.5 border-b border-border/80">
                    <p className="text-xs font-bold text-ink">{user?.name || 'Shah Ji Admin'}</p>
                    <p className="text-[11px] text-muted truncate">{user?.email || 'admin@shahji.pk'}</p>
                  </div>

                  <Link
                    to="/menu"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink hover:bg-cream hover:text-primary transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 text-muted" aria-hidden="true" />
                    <span>View Storefront</span>
                  </Link>

                  <Link
                    to="/admin/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink hover:bg-cream hover:text-primary transition-colors"
                  >
                    <Settings className="w-4 h-4 text-muted" aria-hidden="true" />
                    <span>Settings</span>
                  </Link>

                  <div className="my-1 border-t border-border/80" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary-soft transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Search Bar */}
        {onSearchChange && (
          <div className="md:hidden px-4 pt-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={activeSearchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full h-10 bg-surface border border-border rounded-pill pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
