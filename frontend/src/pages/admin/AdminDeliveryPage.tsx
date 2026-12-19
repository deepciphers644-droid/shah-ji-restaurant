import {
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  AdminCard,
  AdminLayout,
  AdminMapPreview,
} from '../../components/admin';
import { Button, Input, Modal, Select, Toggle } from '../../components/ui';
import {
  INITIAL_ADMIN_BRANCHES,
  INITIAL_ADMIN_DELIVERY_ZONES,
} from '../../data/adminRestaurantOps';
import { useToast } from '../../hooks';
import type { AdminDeliveryZone } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

interface ZoneFormState {
  zoneName: string;
  areaName: string;
  cityName: string;
  branchId: string;
  deliveryChargePkr: string;
  estimatedMinutes: string;
  radiusKm: string;
  lat: string;
  lng: string;
  isAvailable: boolean;
}

function createEmptyZoneForm(): ZoneFormState {
  const defaultBranch = INITIAL_ADMIN_BRANCHES[0];
  return {
    zoneName: '',
    areaName: '',
    cityName: defaultBranch?.cityName ?? 'Lahore',
    branchId: defaultBranch?.id ?? '',
    deliveryChargePkr: '150',
    estimatedMinutes: '40',
    radiusKm: '3',
    lat: '31.4700',
    lng: '74.2730',
    isAvailable: true,
  };
}

export function AdminDeliveryPage() {
  const { showToast } = useToast();

  const [zones, setZones] = useState<AdminDeliveryZone[]>(
    INITIAL_ADMIN_DELIVERY_ZONES,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [selectedZoneId, setSelectedZoneId] = useState<string>(
    INITIAL_ADMIN_DELIVERY_ZONES[0]?.id ?? '',
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [formState, setFormState] = useState<ZoneFormState>(createEmptyZoneForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingZone, setDeletingZone] = useState<AdminDeliveryZone | null>(null);

  const cityOptions = useMemo(() => {
    const names = Array.from(new Set(zones.map((z) => z.cityName)));
    return [
      { value: 'all', label: 'All Cities' },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [zones]);

  const filteredZones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return zones.filter((zone) => {
      if (cityFilter !== 'all' && zone.cityName !== cityFilter) return false;
      if (availabilityFilter === 'available' && !zone.isAvailable) return false;
      if (availabilityFilter === 'paused' && zone.isAvailable) return false;
      if (
        q &&
        !zone.zoneName.toLowerCase().includes(q) &&
        !zone.areaName.toLowerCase().includes(q) &&
        !zone.branchName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [zones, searchQuery, cityFilter, availabilityFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    cityFilter !== 'all' ||
    availabilityFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCityFilter('all');
    setAvailabilityFilter('all');
  };

  const selectedZone = useMemo(
    () =>
      zones.find((z) => z.id === selectedZoneId) ??
      filteredZones[0] ??
      zones[0] ??
      null,
    [zones, filteredZones, selectedZoneId],
  );

  const openAddModal = () => {
    setEditingZoneId(null);
    setFormState(createEmptyZoneForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (zone: AdminDeliveryZone) => {
    setEditingZoneId(zone.id);
    setFormState({
      zoneName: zone.zoneName,
      areaName: zone.areaName,
      cityName: zone.cityName,
      branchId: zone.branchId,
      deliveryChargePkr: String(zone.deliveryChargePkr),
      estimatedMinutes: String(zone.estimatedMinutes),
      radiusKm: String(zone.radiusKm),
      lat: String(zone.lat),
      lng: String(zone.lng),
      isAvailable: zone.isAvailable,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleToggleZoneAvailability = (zoneId: string) => {
    const target = zones.find((z) => z.id === zoneId);
    if (!target) return;
    setZones((prev) =>
      prev.map((z) =>
        z.id === zoneId ? { ...z, isAvailable: !z.isAvailable } : z,
      ),
    );
    showToast(
      `${target.zoneName} marked as ${target.isAvailable ? 'Paused' : 'Available'}.`,
    );
  };

  const handleSaveZone = (event: FormEvent) => {
    event.preventDefault();
    const zoneName = formState.zoneName.trim();
    const areaName = formState.areaName.trim();
    const charge = Number(formState.deliveryChargePkr);
    const estMins = Number(formState.estimatedMinutes);
    const radius = Number(formState.radiusKm);
    const lat = Number(formState.lat);
    const lng = Number(formState.lng);

    if (!zoneName || !areaName) {
      setFormError('Zone name and delivery area are required.');
      return;
    }
    if (!Number.isFinite(charge) || charge < 0) {
      setFormError('Delivery charge must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(estMins) || estMins <= 0) {
      setFormError('Estimated delivery time must be greater than 0 minutes.');
      return;
    }

    const branch = INITIAL_ADMIN_BRANCHES.find((b) => b.id === formState.branchId);
    const branchName = branch?.name ?? INITIAL_ADMIN_BRANCHES[0].name;

    if (editingZoneId) {
      setZones((prev) =>
        prev.map((z) =>
          z.id === editingZoneId
            ? {
                ...z,
                zoneName,
                areaName,
                cityName: formState.cityName.trim() || 'Lahore',
                branchId: formState.branchId,
                branchName,
                deliveryChargePkr: Math.round(charge),
                estimatedMinutes: Math.round(estMins),
                radiusKm: Number.isFinite(radius) && radius > 0 ? radius : 3,
                lat: Number.isFinite(lat) ? lat : 31.5204,
                lng: Number.isFinite(lng) ? lng : 74.3587,
                isAvailable: formState.isAvailable,
              }
            : z,
        ),
      );
      setSelectedZoneId(editingZoneId);
      showToast(`${zoneName} updated.`);
    } else {
      const nextId = `zone-${Date.now()}`;
      const nextZone: AdminDeliveryZone = {
        id: nextId,
        zoneName,
        areaName,
        cityName: formState.cityName.trim() || 'Lahore',
        branchId: formState.branchId,
        branchName,
        deliveryChargePkr: Math.round(charge),
        estimatedMinutes: Math.round(estMins),
        radiusKm: Number.isFinite(radius) && radius > 0 ? radius : 3,
        lat: Number.isFinite(lat) ? lat : 31.5204,
        lng: Number.isFinite(lng) ? lng : 74.3587,
        isAvailable: formState.isAvailable,
      };
      setZones((prev) => [nextZone, ...prev]);
      setSelectedZoneId(nextId);
      showToast(`${zoneName} created.`);
    }

    setFormOpen(false);
  };

  const handleConfirmDeleteZone = () => {
    if (!deletingZone) return;
    setZones((prev) => prev.filter((z) => z.id !== deletingZone.id));
    if (selectedZoneId === deletingZone.id) {
      setSelectedZoneId('');
    }
    showToast(`${deletingZone.zoneName} removed.`);
    setDeletingZone(null);
  };

  return (
    <AdminLayout
      pageTitle="Delivery Management"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search delivery areas, zones, branches..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Delivery Management
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Placeholder map preview</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Configure delivery zones, areas, charges, ETA windows, and serving branches.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddModal}
          >
            Add Delivery Zone
          </Button>
        </div>

        {/* Filters */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-4 space-y-1.5">
              <label htmlFor="zone-search" className="block text-xs font-bold text-ink">
                Search Zones & Areas
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="zone-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Johar Town, Gulberg..."
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary"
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

            <div className="sm:col-span-3">
              <Select
                label="Availability"
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Zones' },
                  { value: 'available', label: 'Available' },
                  { value: 'paused', label: 'Paused' },
                ]}
              />
            </div>

            <div className="sm:col-span-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                disabled={!hasActiveFilters}
                onClick={resetFilters}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                Reset
              </Button>
            </div>
          </div>
        </AdminCard>

        {/* Main Split: Zones Table + Coverage Map Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8">
            <AdminCard padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                    <Truck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                    Delivery Zones
                  </h2>
                </div>
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {filteredZones.length} zones
                </span>
              </div>

              {filteredZones.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-3">
                  <p className="text-base font-bold text-ink">No delivery zones found</p>
                  <p className="text-sm text-muted">
                    Adjust your search or add a new delivery zone.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    {hasActiveFilters && (
                      <Button variant="secondary" size="sm" onClick={resetFilters}>
                        Clear Filters
                      </Button>
                    )}
                    <Button variant="primary" size="sm" onClick={openAddModal}>
                      Add Delivery Zone
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead>
                      <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                        <th className="py-3.5 px-4">Zone & Area</th>
                        <th className="py-3.5 px-4">Branch</th>
                        <th className="py-3.5 px-4 text-right">Charge</th>
                        <th className="py-3.5 px-4">Est. Time</th>
                        <th className="py-3.5 px-4">Availability</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/75 text-sm">
                      {filteredZones.map((zone) => {
                        const isSelected = selectedZone?.id === zone.id;
                        return (
                          <tr
                            key={zone.id}
                            onClick={() => setSelectedZoneId(zone.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-primary-soft/35' : 'hover:bg-cream/45'
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <p className="font-bold text-ink">{zone.zoneName}</p>
                              <p className="text-xs text-muted">
                                {zone.areaName}, {zone.cityName} · {zone.radiusKm} km
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-body whitespace-nowrap">
                              {zone.branchName}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-ink tabular-nums whitespace-nowrap">
                              {formatPKR(zone.deliveryChargePkr)}
                            </td>
                            <td className="py-3.5 px-4 text-body tabular-nums whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                                <span>{zone.estimatedMinutes} mins</span>
                              </span>
                            </td>
                            <td
                              className="py-3.5 px-4 whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleZoneAvailability(zone.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-bold border transition-colors cursor-pointer ${
                                  zone.isAvailable
                                    ? 'bg-emerald-50 text-success border-success/30'
                                    : 'bg-red-50 text-danger border-danger/25'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{zone.isAvailable ? 'Available' : 'Paused'}</span>
                              </button>
                            </td>
                            <td
                              className="py-3.5 px-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(zone)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingZone(zone)}
                                  aria-label={`Delete ${zone.zoneName}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-primary-soft text-primary-dark border border-primary/20 text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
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

          {/* Zone Map Preview */}
          <div className="xl:col-span-4 space-y-4">
            {selectedZone && (
              <>
                <AdminMapPreview
                  title={selectedZone.zoneName}
                  subtitle={`${selectedZone.areaName}, ${selectedZone.cityName}`}
                  primaryLabel={selectedZone.areaName}
                  lat={selectedZone.lat}
                  lng={selectedZone.lng}
                  radiusKm={selectedZone.radiusKm}
                  badgeText={selectedZone.isAvailable ? 'Active Zone' : 'Paused Zone'}
                  footnote="Frontend zone coverage preview (demo coordinates from Shah Ji areas)."
                />

                <AdminCard padding="md" className="space-y-3">
                  <div className="flex items-center gap-2 text-ink">
                    <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <h3 className="font-display text-lg uppercase tracking-tight">
                      Selected Zone Summary
                    </h3>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-input bg-cream/70 border border-border">
                      <dt className="text-muted">Serving Branch</dt>
                      <dd className="font-bold text-ink mt-0.5 truncate">
                        {selectedZone.branchName}
                      </dd>
                    </div>
                    <div className="p-3 rounded-input bg-cream/70 border border-border">
                      <dt className="text-muted">Delivery Charge</dt>
                      <dd className="font-bold text-primary tabular-nums mt-0.5">
                        {formatPKR(selectedZone.deliveryChargePkr)}
                      </dd>
                    </div>
                    <div className="p-3 rounded-input bg-cream/70 border border-border">
                      <dt className="text-muted">Estimated ETA</dt>
                      <dd className="font-bold text-ink tabular-nums mt-0.5">
                        {selectedZone.estimatedMinutes} mins
                      </dd>
                    </div>
                    <div className="p-3 rounded-input bg-cream/70 border border-border">
                      <dt className="text-muted">Coverage Radius</dt>
                      <dd className="font-bold text-ink tabular-nums mt-0.5">
                        {selectedZone.radiusKm} km
                      </dd>
                    </div>
                  </dl>
                </AdminCard>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Delivery Zone Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingZoneId ? 'Edit Delivery Zone' : 'Add Delivery Zone'}
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-zone-form" variant="primary" size="sm">
              {editingZoneId ? 'Save Zone' : 'Add Zone'}
            </Button>
          </div>
        }
      >
        <form id="admin-zone-form" onSubmit={handleSaveZone} className="space-y-4">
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
              label="Zone Name"
              placeholder="e.g. Johar Town Core Zone"
              value={formState.zoneName}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, zoneName: e.target.value }));
                setFormError(null);
              }}
            />
            <Input
              label="Delivery Area"
              placeholder="e.g. Johar Town"
              value={formState.areaName}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, areaName: e.target.value }));
                setFormError(null);
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="City"
              placeholder="Lahore"
              value={formState.cityName}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, cityName: e.target.value }))
              }
            />
            <Select
              label="Associated Branch"
              value={formState.branchId}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, branchId: e.target.value }))
              }
              options={INITIAL_ADMIN_BRANCHES.map((branch) => ({
                value: branch.id,
                label: branch.name,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Delivery Charge (Rs.)"
              type="number"
              min={0}
              value={formState.deliveryChargePkr}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  deliveryChargePkr: e.target.value,
                }))
              }
            />
            <Input
              label="Estimated Time (mins)"
              type="number"
              min={5}
              value={formState.estimatedMinutes}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  estimatedMinutes: e.target.value,
                }))
              }
            />
            <Input
              label="Radius (km)"
              type="number"
              step="0.5"
              min={1}
              value={formState.radiusKm}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, radiusKm: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Center Latitude"
              type="number"
              step="0.0001"
              value={formState.lat}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, lat: e.target.value }))
              }
            />
            <Input
              label="Center Longitude"
              type="number"
              step="0.0001"
              value={formState.lng}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, lng: e.target.value }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-ink">Zone Availability</span>
            <Toggle
              value={formState.isAvailable ? 'available' : 'paused'}
              onChange={(val) =>
                setFormState((prev) => ({
                  ...prev,
                  isAvailable: val === 'available',
                }))
              }
              options={[
                { value: 'available', label: 'Available' },
                { value: 'paused', label: 'Paused' },
              ]}
            />
          </div>
        </form>
      </Modal>

      {/* Delete Delivery Zone Confirmation Modal */}
      <Modal
        open={Boolean(deletingZone)}
        onClose={() => setDeletingZone(null)}
        title="Delete Delivery Zone"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeletingZone(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmDeleteZone}>
              Delete Zone
            </Button>
          </div>
        }
      >
        {deletingZone && (
          <p className="text-sm text-body">
            Remove delivery zone{' '}
            <span className="font-bold text-ink">{deletingZone.zoneName}</span> from
            the demo coverage list?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
