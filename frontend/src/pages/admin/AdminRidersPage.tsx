import {
  Bike,
  Info,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Store,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AdminCard,
  AdminLayout,
  AdminMapPreview,
} from '../../components/admin';
import { Button, Input, Modal, Select } from '../../components/ui';
import { useAdminOrders } from '../../context/AdminOrdersContext';
import { INITIAL_ADMIN_BRANCHES } from '../../data/adminRestaurantOps';
import { useToast } from '../../hooks';
import type {
  AdminRider,
  AdminRiderAvailability,
  AdminRiderDeliveryStatus,
} from '../../types/admin';

const AVAILABILITY_OPTIONS: { value: AdminRiderAvailability; label: string }[] = [
  { value: 'Available', label: 'Available' },
  { value: 'On Delivery', label: 'On Delivery' },
  { value: 'Off Duty', label: 'Off Duty' },
];

const DELIVERY_STATUS_OPTIONS: { value: AdminRiderDeliveryStatus; label: string }[] = [
  { value: 'Idle', label: 'Idle' },
  { value: 'Assigned', label: 'Assigned' },
  { value: 'Picked Up', label: 'Picked Up' },
  { value: 'En Route', label: 'En Route' },
  { value: 'Delivered', label: 'Delivered' },
];

function getAvailabilityBadgeClass(availability: AdminRiderAvailability): string {
  switch (availability) {
    case 'Available':
      return 'bg-emerald-50 text-success border-success/30';
    case 'On Delivery':
      return 'bg-amber-50 text-amber-800 border-warning/45';
    case 'Off Duty':
      return 'bg-cream text-muted border-border';
  }
}

interface RiderFormState {
  name: string;
  phone: string;
  vehicleLabel: string;
  branchName: string;
  availability: AdminRiderAvailability;
  email: string;
  password: string;
}

function createEmptyRiderForm(): RiderFormState {
  return {
    name: '',
    phone: '',
    vehicleLabel: 'Honda CD-70 · LHR-',
    branchName: INITIAL_ADMIN_BRANCHES[0]?.name ?? 'Sha G — Johar Town',
    availability: 'Available',
    email: '',
    password: '',
  };
}

export function AdminRidersPage() {
  const { showToast } = useToast();
  const { orders, riders, addRider, updateRider, removeRider } = useAdminOrders();

  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [selectedRiderId, setSelectedRiderId] = useState<string>(
    riders[0]?.id ?? '',
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRiderId, setEditingRiderId] = useState<string | null>(null);
  const [formState, setFormState] = useState<RiderFormState>(createEmptyRiderForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [removingRider, setRemovingRider] = useState<AdminRider | null>(null);

  const syncedRiders = useMemo(() => {
    const knownOrderNumbers = new Set(orders.map((order) => order.orderNumber));
    return riders.map((rider) => {
      const liveOrders = orders.filter(
        (order) =>
          order.assignedRiderId === rider.id &&
          order.status !== 'Cancelled' &&
          order.status !== 'Completed',
      );
      const retainedStaticOrders = rider.assignedOrderNumbers.filter(
        (orderNumber) => !knownOrderNumbers.has(orderNumber),
      );
      const mergedOrders = Array.from(
        new Set([...liveOrders.map((order) => order.orderNumber), ...retainedStaticOrders]),
      );
      const activeLiveOrder = liveOrders[0];
      const liveArea =
        activeLiveOrder?.deliveryAddress
          ?.split(',')
          .map((part) => part.trim())
          .slice(-2, -1)[0] ||
        activeLiveOrder?.branchName?.replace('Sha G — ', '') ||
        undefined;

      return {
        ...rider,
        assignedOrderNumbers: mergedOrders,
        activeDeliveryArea: liveArea ?? rider.activeDeliveryArea,
        activeDestinationAddress:
          activeLiveOrder?.deliveryAddress ?? rider.activeDestinationAddress,
      };
    });
  }, [riders, orders]);

  const branchOptions = useMemo(() => {
    const names = Array.from(new Set(syncedRiders.map((r) => r.branchName)));
    return [
      { value: 'all', label: 'All Branches' },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [syncedRiders]);

  const filteredRiders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return syncedRiders.filter((rider) => {
      if (availabilityFilter !== 'all' && rider.availability !== availabilityFilter) {
        return false;
      }
      if (branchFilter !== 'all' && rider.branchName !== branchFilter) {
        return false;
      }
      if (q) {
        const matchOrder = rider.assignedOrderNumbers.some((ord) =>
          ord.toLowerCase().includes(q),
        );
        if (
          !rider.name.toLowerCase().includes(q) &&
          !rider.phone.toLowerCase().includes(q) &&
          !rider.branchName.toLowerCase().includes(q) &&
          !matchOrder
        ) {
          return false;
        }
      }
      return true;
    });
  }, [syncedRiders, searchQuery, availabilityFilter, branchFilter]);

  const selectedRider = useMemo(
    () =>
      syncedRiders.find((r) => r.id === selectedRiderId) ??
      filteredRiders[0] ??
      syncedRiders[0] ??
      null,
    [syncedRiders, filteredRiders, selectedRiderId],
  );

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    availabilityFilter !== 'all' ||
    branchFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setAvailabilityFilter('all');
    setBranchFilter('all');
  };

  const handleAvailabilityChange = (
    riderId: string,
    nextAvailability: AdminRiderAvailability,
  ) => {
    const target = riders.find((r) => r.id === riderId);
    if (!target) return;

    updateRider(riderId, {
      availability: nextAvailability,
      deliveryStatus:
        nextAvailability === 'Off Duty' ? 'Idle' : target.deliveryStatus,
    });
    showToast(`${target.name} availability set to ${nextAvailability}.`);
  };

  const handleDeliveryStatusChange = (
    riderId: string,
    nextStatus: AdminRiderDeliveryStatus,
  ) => {
    const target = riders.find((r) => r.id === riderId);
    if (!target) return;

    updateRider(riderId, {
      deliveryStatus: nextStatus,
      availability:
        nextStatus === 'Idle' || nextStatus === 'Delivered'
          ? 'Available'
          : 'On Delivery',
    });
    showToast(`${target.name} delivery status updated to ${nextStatus}.`);
  };

  const openAddRiderModal = () => {
    setEditingRiderId(null);
    setFormState(createEmptyRiderForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEditRiderModal = (rider: AdminRider) => {
    setEditingRiderId(rider.id);
    setFormState({
      name: rider.name,
      phone: rider.phone,
      vehicleLabel: rider.vehicleLabel,
      branchName: rider.branchName,
      availability: rider.availability,
      email: (rider as AdminRider & { email?: string }).email ?? '',
      password: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveRider = (event: FormEvent) => {
    event.preventDefault();
    const name = formState.name.trim();
    const phone = formState.phone.trim();
    if (!name || !phone) {
      setFormError('Rider name and contact phone are required.');
      return;
    }

    if (editingRiderId) {
      const existing = riders.find((r) => r.id === editingRiderId);
      updateRider(editingRiderId, {
        name,
        phone,
        vehicleLabel:
          formState.vehicleLabel.trim() || existing?.vehicleLabel || 'Honda CD-70',
        branchName: formState.branchName,
        availability: formState.availability,
        email: formState.email.trim() || undefined,
        password: formState.password || undefined,
      });
      showToast(`${name} profile updated.`);
    } else {
      const nextId = `rider-${Date.now()}`;
      const newRider: AdminRider & { email?: string; password?: string } = {
        id: nextId,
        name,
        phone,
        vehicleLabel: formState.vehicleLabel.trim() || 'Honda CD-70',
        branchName: formState.branchName,
        availability: formState.availability,
        deliveryStatus: 'Idle',
        assignedOrderNumbers: [],
        email: formState.email.trim() || undefined,
        password: formState.password || undefined,
      };

      addRider(newRider);
      setSelectedRiderId(nextId);
      showToast(`${name} added to rider roster.`);
    }

    setModalOpen(false);
    setEditingRiderId(null);
    setFormState(createEmptyRiderForm());
    setFormError(null);
  };

  const handleConfirmRemoveRider = () => {
    if (!removingRider) return;
    const removedId = removingRider.id;
    const removedName = removingRider.name;
    removeRider(removedId);
    if (selectedRiderId === removedId) {
      const remaining = riders.find((r) => r.id !== removedId);
      setSelectedRiderId(remaining?.id ?? '');
    }
    showToast(`${removedName} removed from rider roster.`);
    setRemovingRider(null);
  };

  const selectedRiderBranch = useMemo(
    () =>
      INITIAL_ADMIN_BRANCHES.find(
        (b) => b.name === selectedRider?.branchName,
      ) ?? INITIAL_ADMIN_BRANCHES[0],
    [selectedRider],
  );

  const hasActiveRoute = Boolean(
    selectedRider &&
      selectedRider.assignedOrderNumbers.length > 0 &&
      selectedRider.activeDeliveryArea,
  );

  return (
    <AdminLayout
      pageTitle="Riders"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search riders, phone, branch, order #..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Rider Management
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · No live GPS tracking</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Monitor rider availability, assigned orders (synced with Orders), delivery statuses, and route previews.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddRiderModal}
          >
            Add Rider
          </Button>
        </div>

        {/* Filters */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-5 space-y-1.5">
              <label htmlFor="rider-search-input" className="block text-xs font-bold text-ink">
                Search Riders
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="rider-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name, phone, or SHAG-1029..."
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <Select
                label="Availability"
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Availability' },
                  ...AVAILABILITY_OPTIONS,
                ]}
              />
            </div>

            <div className="sm:col-span-2">
              <Select
                label="Branch"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                options={branchOptions}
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

        {/* Main Split: Riders Table + Active Delivery Map Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8">
            <AdminCard padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                    <Bike className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                    Delivery Riders
                  </h2>
                </div>
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {filteredRiders.length} riders
                </span>
              </div>

              {filteredRiders.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-full bg-cream border border-border flex items-center justify-center text-muted">
                    <Bike className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="text-base font-bold text-ink">No riders match filters</p>
                  {hasFilters && (
                    <Button variant="primary" size="sm" onClick={resetFilters}>
                      Clear Filters
                    </Button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[820px]">
                    <thead>
                      <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                        <th className="py-3.5 px-4">Rider</th>
                        <th className="py-3.5 px-4">Contact</th>
                        <th className="py-3.5 px-4">Availability</th>
                        <th className="py-3.5 px-4">Assigned Orders</th>
                        <th className="py-3.5 px-4">Delivery Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/75 text-sm">
                      {filteredRiders.map((rider) => {
                        const isSelected = selectedRider?.id === rider.id;
                        return (
                          <tr
                            key={rider.id}
                            onClick={() => setSelectedRiderId(rider.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-primary-soft/35' : 'hover:bg-cream/45'
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-ink">{rider.name}</p>
                              <p className="text-xs text-muted">
                                {rider.vehicleLabel} · {rider.branchName.replace('Sha G — ', '')}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-ink tabular-nums whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                                <span>{rider.phone}</span>
                              </span>
                            </td>
                            <td
                              className="py-3.5 px-4 whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                aria-label={`Availability for ${rider.name}`}
                                value={rider.availability}
                                onChange={(e) =>
                                  handleAvailabilityChange(
                                    rider.id,
                                    e.target.value as AdminRiderAvailability,
                                  )
                                }
                                className={`px-3 py-1 rounded-pill text-xs font-bold border focus:outline-none cursor-pointer ${getAvailabilityBadgeClass(
                                  rider.availability,
                                )}`}
                              >
                                {AVAILABILITY_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {rider.assignedOrderNumbers.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {rider.assignedOrderNumbers.map((ord) => (
                                    <span
                                      key={ord}
                                      className="px-2.5 py-0.5 rounded-pill bg-primary-soft text-primary-dark text-xs font-bold tabular-nums"
                                    >
                                      {ord}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs text-muted">No orders</span>
                              )}
                            </td>
                            <td
                              className="py-3.5 px-4 whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                aria-label={`Delivery status for ${rider.name}`}
                                value={rider.deliveryStatus}
                                onChange={(e) =>
                                  handleDeliveryStatusChange(
                                    rider.id,
                                    e.target.value as AdminRiderDeliveryStatus,
                                  )
                                }
                                className="px-3 py-1.5 rounded-input bg-surface border border-border text-xs font-semibold text-ink focus:outline-none focus:border-primary cursor-pointer"
                              >
                                {DELIVERY_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td
                              className="py-3.5 px-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedRiderId(rider.id)}
                                  title="Preview route"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                                >
                                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Preview</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditRiderModal(rider)}
                                  aria-label={`Edit ${rider.name}`}
                                  title="Edit rider"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-cream border border-border text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRemovingRider(rider)}
                                  aria-label={`Remove ${rider.name}`}
                                  title="Remove rider"
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-soft border border-primary/20 text-primary-dark hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </AdminCard>
          </div>

          {/* Active Delivery Map Preview */}
          <div className="xl:col-span-4 space-y-4">
            {selectedRider && (
              <>
                <AdminMapPreview
                  title={
                    hasActiveRoute
                      ? `${selectedRider.name} · ${selectedRider.assignedOrderNumbers.join(', ')}`
                      : selectedRider.name
                  }
                  subtitle={
                    hasActiveRoute
                      ? `${selectedRider.branchName} → ${selectedRider.activeDeliveryArea}`
                      : `${selectedRider.branchName} (Standby)`
                  }
                  primaryLabel={selectedRider.branchName.replace('Sha G — ', '')}
                  secondaryLabel={
                    hasActiveRoute ? selectedRider.activeDeliveryArea : undefined
                  }
                  lat={selectedRider.activeLat ?? selectedRiderBranch.lat}
                  lng={selectedRider.activeLng ?? selectedRiderBranch.lng}
                  badgeText={
                    hasActiveRoute
                      ? selectedRider.deliveryStatus
                      : selectedRider.availability
                  }
                  showRoute={hasActiveRoute}
                  footnote="Frontend route preview only. No live GPS tracking is connected."
                />

                <AdminCard padding="md" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg uppercase tracking-tight text-ink">
                      Rider Dispatch Summary
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-pill text-xs font-bold border ${getAvailabilityBadgeClass(
                        selectedRider.availability,
                      )}`}
                    >
                      {selectedRider.availability}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-border/75">
                      <span className="text-muted">Contact</span>
                      <span className="font-bold text-ink tabular-nums">
                        {selectedRider.phone}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-border/75">
                      <span className="text-muted">Home Branch</span>
                      <span className="font-semibold text-ink inline-flex items-center gap-1">
                        <Store className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        {selectedRider.branchName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-border/75">
                      <span className="text-muted">Current Status</span>
                      <span className="font-bold text-primary">
                        {selectedRider.deliveryStatus}
                      </span>
                    </div>
                    <div className="pt-1">
                      <span className="text-muted block">Active Destination</span>
                      <span className="font-semibold text-ink block mt-0.5">
                        {selectedRider.activeDestinationAddress ??
                          'No active delivery destination assigned'}
                      </span>
                    </div>
                  </div>
                </AdminCard>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Rider Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingRiderId(null);
        }}
        title={editingRiderId ? 'Edit Delivery Rider' : 'Add Delivery Rider'}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                setEditingRiderId(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="admin-rider-form" variant="primary" size="sm">
              {editingRiderId ? 'Save Changes' : 'Add Rider'}
            </Button>
          </div>
        }
      >
        <form id="admin-rider-form" onSubmit={handleSaveRider} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Rider Name"
              placeholder="e.g. Bilal Akram"
              value={formState.name}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, name: e.target.value }));
                setFormError(null);
              }}
            />
            <Input
              label="Contact Number"
              placeholder="e.g. 0300-1234567"
              value={formState.phone}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, phone: e.target.value }));
                setFormError(null);
              }}
            />
          </div>

          <Input
            label="Vehicle & Plate"
            placeholder="e.g. Honda CD-70 · LHR-4120"
            value={formState.vehicleLabel}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, vehicleLabel: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Assigned Branch"
              value={formState.branchName}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, branchName: e.target.value }))
              }
              options={INITIAL_ADMIN_BRANCHES.map((branch) => ({
                value: branch.name,
                label: branch.name,
              }))}
            />
            <Select
              label="Availability"
              value={formState.availability}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  availability: e.target.value as AdminRiderAvailability,
                }))
              }
              options={AVAILABILITY_OPTIONS}
            />
          </div>

          <div className="pt-2 border-t border-border/80 space-y-3">
            <p className="text-xs font-bold text-ink">
              Rider App Login (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Login Email"
                type="email"
                placeholder="e.g. rider@shahji.pk"
                value={formState.email}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, email: e.target.value }))
                }
              />
              <Input
                label={editingRiderId ? 'New Password (optional)' : 'Password (min 6 chars)'}
                type="password"
                placeholder="Set rider password"
                value={formState.password}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, password: e.target.value }))
                }
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Remove Rider Confirmation Modal */}
      <Modal
        open={Boolean(removingRider)}
        onClose={() => setRemovingRider(null)}
        title="Remove Rider"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRemovingRider(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmRemoveRider}>
              Remove Rider
            </Button>
          </div>
        }
      >
        {removingRider && (
          <p className="text-sm text-body">
            Remove{' '}
            <span className="font-bold text-ink">{removingRider.name}</span> from the
            local session rider roster?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
