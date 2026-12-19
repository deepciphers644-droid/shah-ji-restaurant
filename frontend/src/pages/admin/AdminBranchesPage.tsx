import {
  CheckCircle2,
  Clock,
  Eye,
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
import { AdminCard, AdminLayout, AdminMapPreview } from '../../components/admin';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
  Toggle,
} from '../../components/ui';
import { INITIAL_ADMIN_BRANCHES } from '../../data/adminRestaurantOps';
import { useToast } from '../../hooks';
import type { AdminBranch } from '../../types/admin';

interface BranchFormState {
  name: string;
  cityName: string;
  areaName: string;
  address: string;
  phone: string;
  openingHours: string;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  isActive: boolean;
}

function createEmptyBranchForm(): BranchFormState {
  return {
    name: '',
    cityName: 'Lahore',
    areaName: '',
    address: '',
    phone: '',
    openingHours: '12:00 PM – 02:00 AM',
    deliveryAvailable: true,
    pickupAvailable: true,
    isActive: true,
  };
}

export function AdminBranchesPage() {
  const { showToast } = useToast();

  const [branches, setBranches] = useState<AdminBranch[]>(INITIAL_ADMIN_BRANCHES);
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [viewingBranch, setViewingBranch] = useState<AdminBranch | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [formState, setFormState] = useState<BranchFormState>(createEmptyBranchForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<AdminBranch | null>(null);

  const cityOptions = useMemo(() => {
    const names = Array.from(new Set(branches.map((b) => b.cityName)));
    return [
      { value: 'all', label: 'All Cities' },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [branches]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((branch) => {
      if (cityFilter !== 'all' && branch.cityName !== cityFilter) return false;
      if (statusFilter === 'active' && !branch.isActive) return false;
      if (statusFilter === 'inactive' && branch.isActive) return false;
      if (
        q &&
        !branch.name.toLowerCase().includes(q) &&
        !branch.address.toLowerCase().includes(q) &&
        !branch.cityName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [branches, searchQuery, cityFilter, statusFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || cityFilter !== 'all' || statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCityFilter('all');
    setStatusFilter('all');
  };

  const openAddModal = () => {
    setEditingBranchId(null);
    setFormState(createEmptyBranchForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (branch: AdminBranch) => {
    setEditingBranchId(branch.id);
    setFormState({
      name: branch.name,
      cityName: branch.cityName,
      areaName: branch.areaName,
      address: branch.address,
      phone: branch.phone,
      openingHours: branch.openingHours,
      deliveryAvailable: branch.deliveryAvailable,
      pickupAvailable: branch.pickupAvailable,
      isActive: branch.isActive,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleToggleBranchStatus = (branchId: string) => {
    const target = branches.find((b) => b.id === branchId);
    if (!target) return;
    setBranches((prev) =>
      prev.map((b) => (b.id === branchId ? { ...b, isActive: !b.isActive } : b)),
    );
    showToast(
      `${target.name} marked as ${target.isActive ? 'Inactive' : 'Active'}.`,
    );
  };

  const handleSaveBranch = (event: FormEvent) => {
    event.preventDefault();
    const name = formState.name.trim();
    const address = formState.address.trim();
    const phone = formState.phone.trim();

    if (!name || !address || !phone) {
      setFormError('Branch name, address, and contact number are required.');
      return;
    }

    if (editingBranchId) {
      setBranches((prev) =>
        prev.map((b) =>
          b.id === editingBranchId
            ? {
                ...b,
                name,
                cityName: formState.cityName.trim() || 'Lahore',
                areaName: formState.areaName.trim() || b.areaName,
                address,
                phone,
                openingHours: formState.openingHours.trim() || '12:00 PM – 02:00 AM',
                deliveryAvailable: formState.deliveryAvailable,
                pickupAvailable: formState.pickupAvailable,
                isActive: formState.isActive,
              }
            : b,
        ),
      );
      showToast(`${name} updated.`);
    } else {
      const nextBranch: AdminBranch = {
        id: `branch-${Date.now()}`,
        name,
        cityName: formState.cityName.trim() || 'Lahore',
        areaName: formState.areaName.trim() || 'Central',
        address,
        phone,
        openingHours: formState.openingHours.trim() || '12:00 PM – 02:00 AM',
        deliveryAvailable: formState.deliveryAvailable,
        pickupAvailable: formState.pickupAvailable,
        isActive: formState.isActive,
        lat: 31.5204,
        lng: 74.3587,
      };
      setBranches((prev) => [nextBranch, ...prev]);
      showToast(`${name} added.`);
    }

    setFormOpen(false);
  };

  const handleConfirmDeleteBranch = () => {
    if (!deletingBranch) return;
    setBranches((prev) => prev.filter((b) => b.id !== deletingBranch.id));
    showToast(`${deletingBranch.name} removed.`);
    setDeletingBranch(null);
  };

  return (
    <AdminLayout
      pageTitle="Restaurant Branches"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search branch name, city, address..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Restaurant Branches
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Local session only</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Manage Shah Ji outlets, addresses, opening hours, and service availability.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddModal}
          >
            Add Branch
          </Button>
        </div>

        {/* Filters */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-4 space-y-1.5">
              <label htmlFor="branch-search" className="block text-xs font-bold text-ink">
                Search Branches
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="branch-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search branch name or street..."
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
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Branches' },
                  { value: 'active', label: 'Active Only' },
                  { value: 'inactive', label: 'Inactive Only' },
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

        {/* Branches Table */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Store className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Branches Directory
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {filteredBranches.length} branches
            </span>
          </div>

          {filteredBranches.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-base font-bold text-ink">No matching branches found</p>
              <p className="text-sm text-muted">
                Clear filters or add a new branch outlet.
              </p>
              <div className="flex items-center justify-center gap-3">
                {hasActiveFilters && (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Clear Filters
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={openAddModal}>
                  Add Branch
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                    <th className="py-3.5 px-4">Branch</th>
                    <th className="py-3.5 px-4">City</th>
                    <th className="py-3.5 px-4">Contact</th>
                    <th className="py-3.5 px-4">Opening Hours</th>
                    <th className="py-3.5 px-4">Services</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredBranches.map((branch) => (
                    <tr key={branch.id} className="hover:bg-cream/45 transition-colors">
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <p className="font-bold text-ink">{branch.name}</p>
                        <p className="text-xs text-muted line-clamp-1">{branch.address}</p>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-ink whitespace-nowrap">
                        {branch.cityName}
                      </td>
                      <td className="py-3.5 px-4 text-body tabular-nums whitespace-nowrap">
                        {branch.phone}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-body whitespace-nowrap">
                        {branch.openingHours}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <span
                            className={`px-2 py-0.5 rounded-pill border ${
                              branch.deliveryAvailable
                                ? 'bg-emerald-50 text-success border-success/25'
                                : 'bg-cream text-muted border-border'
                            }`}
                          >
                            Delivery: {branch.deliveryAvailable ? 'On' : 'Off'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-pill border ${
                              branch.pickupAvailable
                                ? 'bg-emerald-50 text-success border-success/25'
                                : 'bg-cream text-muted border-border'
                            }`}
                          >
                            Pickup: {branch.pickupAvailable ? 'On' : 'Off'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleBranchStatus(branch.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-bold border transition-colors cursor-pointer ${
                            branch.isActive
                              ? 'bg-emerald-50 text-success border-success/30'
                              : 'bg-cream text-muted border-border'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{branch.isActive ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingBranch(branch)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(branch)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBranch(branch)}
                            aria-label={`Delete ${branch.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-primary-soft text-primary-dark border border-primary/20 text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>

      {/* View Branch Details Modal */}
      <Modal
        open={Boolean(viewingBranch)}
        onClose={() => setViewingBranch(null)}
        title={viewingBranch?.name ?? 'Branch Details'}
        maxWidthClass="max-w-lg"
        footer={
          viewingBranch && (
            <div className="flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setViewingBranch(null)}
              >
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const target = viewingBranch;
                  setViewingBranch(null);
                  openEditModal(target);
                }}
              >
                Edit Branch
              </Button>
            </div>
          )
        }
      >
        {viewingBranch && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-card bg-cream/65 border border-border space-y-2.5">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold text-ink">
                    {viewingBranch.areaName}, {viewingBranch.cityName}
                  </p>
                  <p className="text-body">{viewingBranch.address}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 tabular-nums text-body">
                <Phone className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>{viewingBranch.phone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-body">
                <Clock className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>{viewingBranch.openingHours}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3 rounded-input border border-border bg-surface">
                <p className="text-muted">Delivery</p>
                <p className="font-bold text-ink mt-1">
                  {viewingBranch.deliveryAvailable ? 'Enabled' : 'Disabled'}
                </p>
              </div>
              <div className="p-3 rounded-input border border-border bg-surface">
                <p className="text-muted">Pick-Up</p>
                <p className="font-bold text-ink mt-1">
                  {viewingBranch.pickupAvailable ? 'Enabled' : 'Disabled'}
                </p>
              </div>
              <div className="p-3 rounded-input border border-border bg-surface">
                <p className="text-muted">Outlet Status</p>
                <p className="font-bold text-ink mt-1">
                  {viewingBranch.isActive ? 'Active' : 'Inactive'}
                </p>
              </div>
            </div>

            <AdminMapPreview
              title={viewingBranch.name}
              subtitle={`${viewingBranch.areaName}, ${viewingBranch.cityName}`}
              primaryLabel={viewingBranch.areaName}
              lat={viewingBranch.lat}
              lng={viewingBranch.lng}
              badgeText={viewingBranch.isActive ? 'Active Outlet' : 'Inactive'}
              footnote="Placeholder location preview (no map API credentials required)."
            />
          </div>
        )}
      </Modal>

      {/* Add / Edit Branch Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingBranchId ? 'Edit Branch' : 'Add Restaurant Branch'}
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-branch-form" variant="primary" size="sm">
              {editingBranchId ? 'Save Branch' : 'Add Branch'}
            </Button>
          </div>
        }
      >
        <form id="admin-branch-form" onSubmit={handleSaveBranch} className="space-y-4">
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
              label="Branch Name"
              placeholder="e.g. Sha G — Model Town"
              value={formState.name}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, name: e.target.value }));
                setFormError(null);
              }}
            />
            <Input
              label="City"
              placeholder="Lahore"
              value={formState.cityName}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, cityName: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Area"
              placeholder="e.g. Model Town"
              value={formState.areaName}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, areaName: e.target.value }))
              }
            />
            <Input
              label="Contact Number"
              placeholder="042-35881122"
              value={formState.phone}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, phone: e.target.value }));
                setFormError(null);
              }}
            />
          </div>

          <Textarea
            label="Full Address"
            rows={2}
            placeholder="Street, block, and landmark..."
            value={formState.address}
            onChange={(e) => {
              setFormState((prev) => ({ ...prev, address: e.target.value }));
              setFormError(null);
            }}
          />

          <Input
            label="Opening Hours"
            placeholder="12:00 PM – 02:00 AM"
            value={formState.openingHours}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, openingHours: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-ink">Delivery</span>
              <Toggle
                value={formState.deliveryAvailable ? 'on' : 'off'}
                onChange={(v) =>
                  setFormState((prev) => ({ ...prev, deliveryAvailable: v === 'on' }))
                }
                options={[
                  { value: 'on', label: 'On' },
                  { value: 'off', label: 'Off' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-ink">Pick-Up</span>
              <Toggle
                value={formState.pickupAvailable ? 'on' : 'off'}
                onChange={(v) =>
                  setFormState((prev) => ({ ...prev, pickupAvailable: v === 'on' }))
                }
                options={[
                  { value: 'on', label: 'On' },
                  { value: 'off', label: 'Off' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-ink">Branch Status</span>
              <Toggle
                value={formState.isActive ? 'active' : 'inactive'}
                onChange={(v) =>
                  setFormState((prev) => ({ ...prev, isActive: v === 'active' }))
                }
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Off' },
                ]}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete Branch Confirmation Modal */}
      <Modal
        open={Boolean(deletingBranch)}
        onClose={() => setDeletingBranch(null)}
        title="Delete Restaurant Branch"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeletingBranch(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmDeleteBranch}>
              Delete Branch
            </Button>
          </div>
        }
      >
        {deletingBranch && (
          <p className="text-sm text-body">
            Remove branch{' '}
            <span className="font-bold text-ink">{deletingBranch.name}</span> from the
            demo branches list?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
