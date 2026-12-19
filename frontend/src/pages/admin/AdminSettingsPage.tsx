import {
  Bell,
  Info,
  Lock,
  Mail,
  Phone,
  RotateCcw,
  Save,
  Settings,
  Store,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import { Button, Input, Select, Textarea } from '../../components/ui';
import { INITIAL_ADMIN_SETTINGS } from '../../data/adminModule4Data';
import { useToast } from '../../hooks';
import type { AdminSettingsState } from '../../types/admin';

export function AdminSettingsPage() {
  const { showToast } = useToast();

  const [settings, setSettings] = useState<AdminSettingsState>(
    INITIAL_ADMIN_SETTINGS,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleSaveAll = (event: FormEvent) => {
    event.preventDefault();
    const { adminProfile, restaurantInfo, general } = settings;

    if (
      !adminProfile.fullName.trim() ||
      !adminProfile.email.trim() ||
      !restaurantInfo.brandName.trim() ||
      !restaurantInfo.primaryPhone.trim()
    ) {
      setFormError(
        'Admin full name, admin email, restaurant name, and primary phone are required.',
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminProfile.email.trim())) {
      setFormError('Enter a valid admin email address.');
      return;
    }

    const prepMins = Number(general.defaultPrepMinutes);
    if (!Number.isFinite(prepMins) || prepMins < 5) {
      setFormError('Default preparation time must be at least 5 minutes.');
      return;
    }

    setFormError(null);
    showToast('Settings saved for this session.');
  };

  const handleResetDefaults = () => {
    setSettings(INITIAL_ADMIN_SETTINGS);
    setFormError(null);
    showToast('Settings restored to defaults.');
  };

  const handlePasswordDemoUpdate = () => {
    if (
      !passwordForm.currentPassword ||
      !passwordForm.newPassword ||
      !passwordForm.confirmPassword
    ) {
      setPasswordError('Complete all password fields to test password update.');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordError(null);
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    showToast('Password updated (frontend demo only).');
  };

  const toggleNotification = (
    key: keyof AdminSettingsState['notifications'],
  ) => {
    setSettings((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [key]: !prev.notifications[key],
      },
    }));
  };

  return (
    <AdminLayout pageTitle="Settings">
      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Settings
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Local session only</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Configure admin profile details, restaurant information, notifications, and general preferences.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={handleResetDefaults}
            >
              Reset Defaults
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<Save className="w-4 h-4" />}
            >
              Save Changes
            </Button>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3.5 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
          >
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* 1. Admin Profile */}
          <AdminCard padding="md" className="space-y-4">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <User className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                  Admin Profile
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Account identity displayed in the admin header
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                value={settings.adminProfile.fullName}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    adminProfile: {
                      ...prev.adminProfile,
                      fullName: e.target.value,
                    },
                  }))
                }
              />
              <Input
                label="Display Title"
                value={settings.adminProfile.roleTitle}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    adminProfile: {
                      ...prev.adminProfile,
                      roleTitle: e.target.value,
                    },
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Admin Email"
                type="email"
                leftIcon={<Mail className="w-4 h-4" />}
                value={settings.adminProfile.email}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    adminProfile: {
                      ...prev.adminProfile,
                      email: e.target.value,
                    },
                  }))
                }
              />
              <Input
                label="Admin Phone"
                leftIcon={<Phone className="w-4 h-4" />}
                value={settings.adminProfile.phone}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    adminProfile: {
                      ...prev.adminProfile,
                      phone: e.target.value,
                    },
                  }))
                }
              />
            </div>
          </AdminCard>

          {/* 2. Restaurant Basic Information */}
          <AdminCard padding="md" className="space-y-4">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border">
              <span className="w-8 h-8 rounded-full bg-warning-soft text-amber-800 inline-flex items-center justify-center">
                <Store className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                  Restaurant Basic Information
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Core restaurant identity and customer support details
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Restaurant Name"
                value={settings.restaurantInfo.brandName}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    restaurantInfo: {
                      ...prev.restaurantInfo,
                      brandName: e.target.value,
                    },
                  }))
                }
              />
              <Input
                label="Default City"
                value={settings.restaurantInfo.defaultCity}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    restaurantInfo: {
                      ...prev.restaurantInfo,
                      defaultCity: e.target.value,
                    },
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Primary Helpline"
                leftIcon={<Phone className="w-4 h-4" />}
                value={settings.restaurantInfo.primaryPhone}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    restaurantInfo: {
                      ...prev.restaurantInfo,
                      primaryPhone: e.target.value,
                    },
                  }))
                }
              />
              <Input
                label="Orders Support Email"
                type="email"
                leftIcon={<Mail className="w-4 h-4" />}
                value={settings.restaurantInfo.supportEmail}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    restaurantInfo: {
                      ...prev.restaurantInfo,
                      supportEmail: e.target.value,
                    },
                  }))
                }
              />
            </div>

            <Textarea
              label="Short Tagline"
              rows={2}
              value={settings.restaurantInfo.tagline}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  restaurantInfo: {
                    ...prev.restaurantInfo,
                    tagline: e.target.value,
                  },
                }))
              }
            />
          </AdminCard>

          {/* 3. Notification Preferences */}
          <AdminCard padding="md" className="space-y-4">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Bell className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                  Notification Preferences
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Choose which operational alerts appear in the admin workspace
                </p>
              </div>
            </div>

            <div className="divide-y divide-border/75">
              {(
                [
                  {
                    key: 'newOrderAlertSound',
                    title: 'New order alert sound',
                    description: 'Highlight incoming website orders with an audio chime.',
                  },
                  {
                    key: 'orderEmailAlerts',
                    title: 'Order confirmation emails',
                    description: 'Send copy of high-value order summaries to admin email.',
                  },
                  {
                    key: 'riderAssignmentAlerts',
                    title: 'Rider dispatch notifications',
                    description: 'Notify desk when riders update delivery status.',
                  },
                  {
                    key: 'dailySummaryDigest',
                    title: 'End-of-day sales summary',
                    description: 'Prepare daily completed & cancelled order recap.',
                  },
                ] as const
              ).map((item) => {
                const checked = settings.notifications[item.key];
                return (
                  <label
                    key={item.key}
                    className="py-3 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">{item.title}</p>
                      <p className="text-xs text-muted">{item.description}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleNotification(item.key)}
                      className="w-5 h-5 accent-primary rounded cursor-pointer shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </AdminCard>

          {/* 4. General Settings */}
          <AdminCard padding="md" className="space-y-4">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border">
              <span className="w-8 h-8 rounded-full bg-warning-soft text-amber-800 inline-flex items-center justify-center">
                <Settings className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                  General Settings
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Regional display, kitchen prep timing, and tax configuration
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Currency Display"
                value={settings.general.currencyLabel}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    general: { ...prev.general, currencyLabel: e.target.value },
                  }))
                }
                options={[
                  { value: 'PKR (Rs.)', label: 'PKR (Rs.)' },
                  { value: 'PKR (Rupees)', label: 'PKR (Rupees)' },
                ]}
              />

              <Select
                label="Timezone"
                value={settings.general.timezone}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    general: { ...prev.general, timezone: e.target.value },
                  }))
                }
                options={[
                  {
                    value: 'Asia/Karachi (PKT, UTC+5)',
                    label: 'Asia/Karachi (PKT, UTC+5)',
                  },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Default Prep Time (mins)"
                type="number"
                min={5}
                value={settings.general.defaultPrepMinutes}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    general: {
                      ...prev.general,
                      defaultPrepMinutes: e.target.value,
                    },
                  }))
                }
              />
              <Input
                label="Sales Tax (%)"
                type="number"
                min={0}
                max={30}
                value={settings.general.taxRatePercent}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    general: {
                      ...prev.general,
                      taxRatePercent: e.target.value,
                    },
                  }))
                }
              />
            </div>
          </AdminCard>
        </div>

        {/* 5. Account Settings */}
        <AdminCard padding="md" className="space-y-4">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-border">
            <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                Account Settings
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Session preferences and password update demonstration (frontend-only)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-4">
              <Select
                label="Auto-Lock Idle Session"
                value={settings.account.sessionTimeoutMinutes}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    account: {
                      ...prev.account,
                      sessionTimeoutMinutes: e.target.value,
                    },
                  }))
                }
                options={[
                  { value: '30', label: 'After 30 minutes' },
                  { value: '60', label: 'After 60 minutes' },
                  { value: '120', label: 'After 2 hours' },
                ]}
              />

              <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                <div>
                  <p className="text-sm font-bold text-ink">
                    Confirm before cancelling orders
                  </p>
                  <p className="text-xs text-muted">
                    Keep safeguards enabled on status updates.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.account.requireConfirmBeforeCancel}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      account: {
                        ...prev.account,
                        requireConfirmBeforeCancel: e.target.checked,
                      },
                    }))
                  }
                  className="w-5 h-5 accent-primary rounded cursor-pointer shrink-0"
                />
              </label>
            </div>

            <div className="lg:col-span-7 space-y-3 pt-2 lg:pt-0 lg:pl-5 lg:border-l lg:border-border">
              <p className="text-sm font-bold text-ink">Change Demo Password</p>
              {passwordError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
                >
                  {passwordError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Current Password"
                  type="password"
                  placeholder="••••••••"
                  value={passwordForm.currentPassword}
                  onChange={(e) => {
                    setPasswordForm((prev) => ({
                      ...prev,
                      currentPassword: e.target.value,
                    }));
                    setPasswordError(null);
                  }}
                />
                <Input
                  label="New Password"
                  type="password"
                  placeholder="Min 6 chars"
                  value={passwordForm.newPassword}
                  onChange={(e) => {
                    setPasswordForm((prev) => ({
                      ...prev,
                      newPassword: e.target.value,
                    }));
                    setPasswordError(null);
                  }}
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Repeat new"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => {
                    setPasswordForm((prev) => ({
                      ...prev,
                      confirmPassword: e.target.value,
                    }));
                    setPasswordError(null);
                  }}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handlePasswordDemoUpdate}
                >
                  Update Password
                </Button>
              </div>
            </div>
          </div>
        </AdminCard>
      </form>
    </AdminLayout>
  );
}
