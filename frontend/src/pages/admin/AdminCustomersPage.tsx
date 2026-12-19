import {
  Eye,
  Info,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShoppingBag,
  User,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminCard, AdminLayout, AdminStatusBadge } from '../../components/admin';
import { Button, Drawer, Select } from '../../components/ui';
import { INITIAL_ADMIN_CUSTOMERS } from '../../data/adminRestaurantOps';
import type { AdminCustomer } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

export function AdminCustomersPage() {
  const [customers] = useState<AdminCustomer[]>(INITIAL_ADMIN_CUSTOMERS);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const cityOptions = useMemo(() => {
    const cities = Array.from(new Set(customers.map((c) => c.city)));
    return [
      { value: 'all', label: 'All Cities' },
      ...cities.map((city) => ({ value: city, label: city })),
    ];
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((customer) => {
      if (cityFilter !== 'all' && customer.city !== cityFilter) return false;
      if (
        q &&
        !customer.name.toLowerCase().includes(q) &&
        !customer.email.toLowerCase().includes(q) &&
        !customer.phone.toLowerCase().includes(q) &&
        !customer.area.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [customers, searchQuery, cityFilter]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  const hasFilters = Boolean(searchQuery.trim()) || cityFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCityFilter('all');
  };

  return (
    <AdminLayout
      pageTitle="Customers"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search customer name, email, phone..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
              Customer Management
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
              <Info className="w-3 h-3 text-primary" aria-hidden="true" />
              <span>Demo Data</span>
            </span>
          </div>
          <p className="text-sm text-body">
            Review customer contact details, order counts, and recent order history.
          </p>
        </div>

        {/* Search & City Filter */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-7 space-y-1.5">
              <label htmlFor="customer-search-input" className="block text-xs font-bold text-ink">
                Search Customers
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="customer-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email, phone, or area..."
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <Select
                label="City"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                options={cityOptions}
              />
            </div>

            <div className="sm:col-span-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                disabled={!hasFilters}
                onClick={resetFilters}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                Reset
              </Button>
            </div>
          </div>
        </AdminCard>

        {/* Customers Table */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Users className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Customer Directory
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {filteredCustomers.length} {filteredCustomers.length === 1 ? 'customer' : 'customers'}
            </span>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-cream border border-border flex items-center justify-center text-muted">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-ink">No matching customers found</p>
              <p className="text-sm text-muted">
                Try clearing your search or selecting another city.
              </p>
              {hasFilters && (
                <Button variant="primary" size="sm" onClick={resetFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                    <th className="py-3.5 px-4">Customer Name</th>
                    <th className="py-3.5 px-4">Email</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4 text-center">Orders</th>
                    <th className="py-3.5 px-4">Last Order</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="hover:bg-cream/45 transition-colors cursor-pointer"
                      onClick={() => setSelectedCustomerId(customer.id)}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-ink">{customer.name}</p>
                        <p className="text-xs text-muted">
                          {customer.area}, {customer.city}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-body whitespace-nowrap">
                        {customer.email || 'Not provided'}
                      </td>
                      <td className="py-3.5 px-4 text-ink font-medium tabular-nums whitespace-nowrap">
                        {customer.phone}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="inline-flex items-center justify-center min-w-[32px] px-2.5 py-0.5 rounded-pill bg-primary-soft text-primary-dark text-xs font-bold tabular-nums">
                          {customer.ordersCount}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-muted tabular-nums whitespace-nowrap">
                        {customer.lastOrderLabel}
                      </td>
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerId(customer.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>

      {/* Customer Detail Drawer */}
      <Drawer
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomerId(null)}
        title={selectedCustomer ? selectedCustomer.name : 'Customer Details'}
        side="right"
        className="sm:max-w-lg"
        footer={
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSelectedCustomerId(null)}
            >
              Close
            </Button>
          </div>
        }
      >
        {selectedCustomer && (
          <div className="space-y-5 text-sm">
            {/* Contact Info */}
            <div className="bg-cream/65 border border-border rounded-card p-4 space-y-2.5">
              <h3 className="font-display text-lg text-ink tracking-tight uppercase">
                Contact Details
              </h3>
              <div className="flex items-center gap-2.5 text-ink">
                <User className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="font-bold">{selectedCustomer.name}</span>
              </div>
              <div className="flex items-center gap-2.5 text-body tabular-nums">
                <Phone className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>{selectedCustomer.phone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-body">
                <Mail className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {selectedCustomer.email || 'Not provided'}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-body">
                <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>
                  {selectedCustomer.area}, {selectedCustomer.city}
                </span>
              </div>
            </div>

            {/* Operational Summary */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-card bg-surface border border-border">
                <p className="text-xs text-muted">Number of Orders</p>
                <p className="font-display text-3xl text-ink tabular-nums mt-1">
                  {selectedCustomer.ordersCount}
                </p>
              </div>
              <div className="p-4 rounded-card bg-surface border border-border">
                <p className="text-xs text-muted">Total Order Value</p>
                <p className="font-display text-3xl text-primary tabular-nums mt-1">
                  {formatPKR(selectedCustomer.totalSpentPkr)}
                </p>
              </div>
            </div>

            {/* Order History */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg text-ink tracking-tight uppercase">
                  Order History
                </h3>
                <span className="text-xs font-semibold text-muted">
                  Recent {selectedCustomer.orderHistory.length} shown
                </span>
              </div>

              <div className="space-y-3">
                {selectedCustomer.orderHistory.map((order) => (
                  <div
                    key={order.orderNumber}
                    className="p-4 rounded-card bg-surface border border-border space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShoppingBag
                          className="w-4 h-4 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-bold text-ink tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span className="text-xs text-muted">· {order.orderType}</span>
                      </div>
                      <AdminStatusBadge status={order.status} />
                    </div>

                    <p className="text-xs text-body">{order.itemsSummary}</p>

                    <div className="flex items-center justify-between pt-2 border-t border-border/75 text-xs">
                      <span className="text-muted tabular-nums">{order.dateLabel}</span>
                      <span className="font-bold text-ink tabular-nums">
                        {formatPKR(order.totalPkr)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </AdminLayout>
  );
}
