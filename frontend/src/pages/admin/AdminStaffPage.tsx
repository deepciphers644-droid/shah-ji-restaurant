import {
  CheckCircle2,
  Info,
  Mail,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import { Button, Input, Modal, Select, Toggle } from '../../components/ui';
import { INITIAL_ADMIN_STAFF } from '../../data/adminModule4Data';
import { INITIAL_ADMIN_BRANCHES } from '../../data/adminRestaurantOps';
import { useToast } from '../../hooks';
import type {
  AdminStaffMember,
  AdminStaffRole,
  AdminStaffStatus,
} from '../../types/admin';

const ROLE_OPTIONS: { value: AdminStaffRole; label: string }[] = [
  { value: 'Admin', label: 'Admin' },
  { value: 'Staff', label: 'Staff' },
  { value: 'Rider', label: 'Rider' },
];

interface StaffFormState {
  name: string;
  email: string;
  phone: string;
  role: AdminStaffRole;
  status: AdminStaffStatus;
  branchName: string;
}

function createEmptyStaffForm(): StaffFormState {
  return {
    name: '',
    email: '',
    phone: '',
    role: 'Staff',
    status: 'Active',
    branchName: INITIAL_ADMIN_BRANCHES[0]?.name ?? 'Sha G — Johar Town',
  };
}

export function AdminStaffPage() {
  const { showToast } = useToast();

  const [staffList, setStaffList] =
    useState<AdminStaffMember[]>(INITIAL_ADMIN_STAFF);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | AdminStaffRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AdminStaffStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [formState, setFormState] = useState<StaffFormState>(createEmptyStaffForm);
  const [formError, setFormError] = useState<string | null>(null);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((member) => {
      if (roleFilter !== 'all' && member.role !== roleFilter) return false;
      if (statusFilter !== 'all' && member.status !== statusFilter) return false;
      if (
        q &&
        !member.name.toLowerCase().includes(q) &&
        !member.email.toLowerCase().includes(q) &&
        !member.phone.toLowerCase().includes(q) &&
        !member.branchName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [staffList, searchQuery, roleFilter, statusFilter]);

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    roleFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setStatusFilter('all');
  };

  const openAddModal = () => {
    setEditingStaffId(null);
    setFormState(createEmptyStaffForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (member: AdminStaffMember) => {
    setEditingStaffId(member.id);
    setFormState({
      name: member.name,
      email: member.email,
      phone: member.phone,
      role: member.role,
      status: member.status,
      branchName: member.branchName,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleRoleChange = (memberId: string, nextRole: AdminStaffRole) => {
    const target = staffList.find((m) => m.id === memberId);
    if (!target || target.role === nextRole) return;
    setStaffList((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: nextRole } : m)),
    );
    showToast(`${target.name} role updated to ${nextRole}.`);
  };

  const handleToggleStatus = (memberId: string) => {
    const target = staffList.find((m) => m.id === memberId);
    if (!target) return;
    const nextStatus: AdminStaffStatus =
      target.status === 'Active' ? 'Inactive' : 'Active';
    setStaffList((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, status: nextStatus } : m)),
    );
    showToast(`${target.name} marked as ${nextStatus}.`);
  };

  const handleSaveStaff = (event: FormEvent) => {
    event.preventDefault();
    const name = formState.name.trim();
    const email = formState.email.trim();
    const phone = formState.phone.trim();

    if (!name || !email) {
      setFormError('Staff name and email address are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Enter a valid email address.');
      return;
    }

    if (editingStaffId) {
      setStaffList((prev) =>
        prev.map((m) =>
          m.id === editingStaffId
            ? {
                ...m,
                name,
                email,
                phone: phone || m.phone,
                role: formState.role,
                status: formState.status,
                branchName: formState.branchName,
              }
            : m,
        ),
      );
      showToast(`${name} profile updated.`);
    } else {
      const nextMember: AdminStaffMember = {
        id: `staff-${Date.now()}`,
        name,
        email,
        phone: phone || '0300-0000000',
        role: formState.role,
        status: formState.status,
        branchName: formState.branchName,
        lastActiveLabel: 'Just added',
      };
      setStaffList((prev) => [nextMember, ...prev]);
      showToast(`${name} added as ${formState.role}.`);
    }

    setModalOpen(false);
  };

  return (
    <AdminLayout
      pageTitle="Staff & Access Control"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search staff name, email, branch..."
    >
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Staff & Access Control
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Frontend role labels only</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Manage team accounts, assigned roles (Admin, Staff, Rider), and account status. Frontend demonstration only; server-side permission enforcement is not active.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddModal}
          >
            Add Staff
          </Button>
        </div>

        {/* Filters Card */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-5 space-y-1.5">
              <label htmlFor="staff-search-input" className="block text-xs font-bold text-ink">
                Search Team Members
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="staff-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email, or branch..."
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <Select
                label="Role"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as 'all' | AdminStaffRole)
                }
                options={[
                  { value: 'all', label: 'All Roles' },
                  ...ROLE_OPTIONS,
                ]}
              />
            </div>

            <div className="sm:col-span-2">
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | AdminStaffStatus)
                }
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'Active', label: 'Active' },
                  { value: 'Inactive', label: 'Inactive' },
                ]}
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

        {/* Staff Table */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Staff Directory
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {filteredStaff.length} {filteredStaff.length === 1 ? 'member' : 'members'}
            </span>
          </div>

          {filteredStaff.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-cream border border-border flex items-center justify-center text-muted">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-ink">No staff members match filters</p>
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
                    <th className="py-3.5 px-4">Name</th>
                    <th className="py-3.5 px-4">Email</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4">Account Status</th>
                    <th className="py-3.5 px-4">Last Activity</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredStaff.map((member) => (
                    <tr key={member.id} className="hover:bg-cream/45 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-ink">{member.name}</p>
                        <p className="text-xs text-muted inline-flex items-center gap-1 mt-0.5">
                          <Store className="w-3 h-3" aria-hidden="true" />
                          <span>{member.branchName}</span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-ink font-medium">{member.email}</div>
                        <div className="text-xs text-muted tabular-nums">
                          {member.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Role for ${member.name}`}
                          value={member.role}
                          onChange={(e) =>
                            handleRoleChange(member.id, e.target.value as AdminStaffRole)
                          }
                          className="px-3 py-1.5 rounded-input bg-surface border border-border text-xs font-bold text-ink focus:outline-none focus:border-primary cursor-pointer"
                        >
                          {ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(member.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-bold border transition-colors cursor-pointer ${
                            member.status === 'Active'
                              ? 'bg-emerald-50 text-success border-success/30'
                              : 'bg-red-50 text-danger border-danger/25'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{member.status}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-muted whitespace-nowrap">
                        {member.lastActiveLabel}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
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

      {/* Add / Edit Staff Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaffId ? 'Edit Staff Member' : 'Add Staff Member'}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-staff-form" variant="primary" size="sm">
              {editingStaffId ? 'Save Changes' : 'Add Staff'}
            </Button>
          </div>
        }
      >
        <form id="admin-staff-form" onSubmit={handleSaveStaff} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {formError}
            </div>
          )}

          <Input
            label="Full Name"
            placeholder="e.g. Bilal Akram"
            value={formState.name}
            onChange={(e) => {
              setFormState((prev) => ({ ...prev, name: e.target.value }));
              setFormError(null);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="name@shahji.pk"
              leftIcon={<Mail className="w-4 h-4" />}
              value={formState.email}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, email: e.target.value }));
                setFormError(null);
              }}
            />
            <Input
              label="Phone Number"
              placeholder="0300-1234567"
              leftIcon={<Phone className="w-4 h-4" />}
              value={formState.phone}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, phone: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Role"
              value={formState.role}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  role: e.target.value as AdminStaffRole,
                }))
              }
              options={ROLE_OPTIONS}
            />
            <Select
              label="Assigned Branch"
              value={formState.branchName}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, branchName: e.target.value }))
              }
              options={INITIAL_ADMIN_BRANCHES.map((b) => ({
                value: b.name,
                label: b.name,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-ink">Account Status</span>
            <Toggle
              value={formState.status}
              onChange={(val) =>
                setFormState((prev) => ({
                  ...prev,
                  status: val as AdminStaffStatus,
                }))
              }
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' },
              ]}
            />
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
