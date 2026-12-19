import {
  ArrowRight,
  CheckCircle2,
  Eye,
  ImagePlus,
  Info,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import {
  Button,
  Input,
  Modal,
  Select,
  Tabs,
  Textarea,
  Toggle,
  type TabItem,
} from '../../components/ui';
import {
  ADMIN_IMAGE_PRESETS,
  INITIAL_ADMIN_PROMOTIONS,
} from '../../data/adminOperations';
import { useToast } from '../../hooks';
import type { AdminPromotion, AdminPromotionKind } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

type PromoTabId = 'all' | AdminPromotionKind;

const PROMO_KIND_LABELS: Record<AdminPromotionKind, string> = {
  deal: 'Promotional Deal',
  discount: 'Discount Offer',
  combo: 'Combo Offer',
  banner: 'Promotional Banner',
  homepage: 'Homepage Content',
};

interface PromotionFormState {
  kind: AdminPromotionKind;
  title: string;
  subtitle: string;
  badgeText: string;
  discountLabel: string;
  pricePkr: string;
  originalPricePkr: string;
  imageUrl: string;
  placementLabel: string;
  ctaLabel: string;
  isActive: boolean;
}

function createEmptyPromoForm(): PromotionFormState {
  return {
    kind: 'deal',
    title: '',
    subtitle: '',
    badgeText: 'Hot Deal',
    discountLabel: 'Save Rs. 200',
    pricePkr: '',
    originalPricePkr: '',
    imageUrl: ADMIN_IMAGE_PRESETS[0].url,
    placementLabel: 'Menu Hot Deals Strip',
    ctaLabel: 'Order Now',
    isActive: true,
  };
}

export function AdminPromotionsPage() {
  const { showToast } = useToast();

  const [promotions, setPromotions] =
    useState<AdminPromotion[]>(INITIAL_ADMIN_PROMOTIONS);
  const [activeTab, setActiveTab] = useState<PromoTabId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [formState, setFormState] = useState<PromotionFormState>(createEmptyPromoForm);
  const [formError, setFormError] = useState<string | null>(null);

  const [previewPromo, setPreviewPromo] = useState<AdminPromotion | null>(null);
  const [removingPromo, setRemovingPromo] = useState<AdminPromotion | null>(null);

  const tabItems: TabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Offers', count: promotions.length },
      {
        id: 'deal',
        label: 'Promotional Deals',
        count: promotions.filter((p) => p.kind === 'deal').length,
      },
      {
        id: 'discount',
        label: 'Discount Offers',
        count: promotions.filter((p) => p.kind === 'discount').length,
      },
      {
        id: 'combo',
        label: 'Combo Offers',
        count: promotions.filter((p) => p.kind === 'combo').length,
      },
      {
        id: 'banner',
        label: 'Promotional Banners',
        count: promotions.filter((p) => p.kind === 'banner').length,
      },
      {
        id: 'homepage',
        label: 'Homepage Content',
        count: promotions.filter((p) => p.kind === 'homepage').length,
      },
    ],
    [promotions],
  );

  const filteredPromotions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return promotions.filter((promo) => {
      if (activeTab !== 'all' && promo.kind !== activeTab) return false;
      if (
        q &&
        !promo.title.toLowerCase().includes(q) &&
        !promo.subtitle.toLowerCase().includes(q) &&
        !promo.placementLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [promotions, activeTab, searchQuery]);

  const openAddModal = () => {
    setEditingPromoId(null);
    setFormState({
      ...createEmptyPromoForm(),
      kind: activeTab === 'all' ? 'deal' : activeTab,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (promo: AdminPromotion) => {
    setEditingPromoId(promo.id);
    setFormState({
      kind: promo.kind,
      title: promo.title,
      subtitle: promo.subtitle,
      badgeText: promo.badgeText,
      discountLabel: promo.discountLabel,
      pricePkr: typeof promo.pricePkr === 'number' ? String(promo.pricePkr) : '',
      originalPricePkr:
        typeof promo.originalPricePkr === 'number'
          ? String(promo.originalPricePkr)
          : '',
      imageUrl: promo.imageUrl,
      placementLabel: promo.placementLabel,
      ctaLabel: promo.ctaLabel,
      isActive: promo.isActive,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleToggleActive = (promoId: string) => {
    const target = promotions.find((p) => p.id === promoId);
    if (!target) return;
    setPromotions((prev) =>
      prev.map((p) => (p.id === promoId ? { ...p, isActive: !p.isActive } : p)),
    );
    showToast(
      `${target.title} ${target.isActive ? 'paused' : 'activated'}.`,
    );
  };

  const handleImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (PNG, JPG, or WebP).');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormState((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSavePromotion = (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = formState.title.trim();
    if (!trimmedTitle) {
      setFormError('Promotion title is required.');
      return;
    }

    const price =
      formState.pricePkr.trim() !== '' ? Number(formState.pricePkr) : undefined;
    const originalPrice =
      formState.originalPricePkr.trim() !== ''
        ? Number(formState.originalPricePkr)
        : undefined;

    if (price !== undefined && (!Number.isFinite(price) || price <= 0)) {
      setFormError('Deal price must be greater than 0.');
      return;
    }
    if (
      originalPrice !== undefined &&
      (!Number.isFinite(originalPrice) || originalPrice <= 0)
    ) {
      setFormError('Original price must be greater than 0.');
      return;
    }
    if (price !== undefined && originalPrice !== undefined && originalPrice <= price) {
      setFormError('Original price should be greater than the deal price.');
      return;
    }

    if (editingPromoId) {
      setPromotions((prev) =>
        prev.map((p) =>
          p.id === editingPromoId
            ? {
                ...p,
                kind: formState.kind,
                title: trimmedTitle,
                subtitle: formState.subtitle.trim(),
                badgeText: formState.badgeText.trim() || 'Promo',
                discountLabel: formState.discountLabel.trim() || 'Limited Offer',
                pricePkr: price !== undefined ? Math.round(price) : undefined,
                originalPricePkr:
                  originalPrice !== undefined ? Math.round(originalPrice) : undefined,
                imageUrl: formState.imageUrl,
                placementLabel:
                  formState.placementLabel.trim() || 'Storefront Spotlight',
                ctaLabel: formState.ctaLabel.trim() || 'Order Now',
                isActive: formState.isActive,
              }
            : p,
        ),
      );
      showToast(`${trimmedTitle} updated.`);
    } else {
      const nextPromo: AdminPromotion = {
        id: `promo-${Date.now()}`,
        kind: formState.kind,
        title: trimmedTitle,
        subtitle:
          formState.subtitle.trim() || 'Limited-time offer at Shah Ji Fast Food.',
        badgeText: formState.badgeText.trim() || 'Promo',
        discountLabel: formState.discountLabel.trim() || 'Special Offer',
        pricePkr: price !== undefined ? Math.round(price) : undefined,
        originalPricePkr:
          originalPrice !== undefined ? Math.round(originalPrice) : undefined,
        imageUrl: formState.imageUrl,
        placementLabel: formState.placementLabel.trim() || 'Menu Hot Deals Strip',
        ctaLabel: formState.ctaLabel.trim() || 'Order Now',
        isActive: formState.isActive,
      };
      setPromotions((prev) => [nextPromo, ...prev]);
      showToast(`${trimmedTitle} added.`);
    }

    setFormOpen(false);
  };

  const handleConfirmRemove = () => {
    if (!removingPromo) return;
    setPromotions((prev) => prev.filter((p) => p.id !== removingPromo.id));
    showToast(`${removingPromo.title} removed.`);
    setRemovingPromo(null);
  };

  return (
    <AdminLayout
      pageTitle="Deals & Promotions"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search deals, banners, combos..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Deals & Promotions
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Local session only</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Manage deals, discounts, combos, promotional banners, and homepage featured content.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddModal}
          >
            Add Promotion
          </Button>
        </div>

        {/* Category Tabs + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="overflow-x-auto pb-1">
            <Tabs
              items={tabItems}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as PromoTabId)}
              ariaLabel="Promotion type tabs"
            />
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter promotions..."
              aria-label="Filter promotions"
              className="w-full min-h-[44px] bg-surface border border-border rounded-pill pl-10 pr-4 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Promotions Grid */}
        {filteredPromotions.length === 0 ? (
          <AdminCard padding="lg" className="text-center space-y-3 py-14">
            <div className="w-12 h-12 mx-auto rounded-full bg-primary-soft text-primary flex items-center justify-center">
              <Tag className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-ink">No promotions found</p>
            <p className="text-sm text-muted">
              Create a new deal, discount, combo, or homepage banner.
            </p>
            <Button variant="primary" size="sm" onClick={openAddModal}>
              Add Promotion
            </Button>
          </AdminCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredPromotions.map((promo) => (
              <AdminCard
                key={promo.id}
                padding="none"
                className="overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Banner Thumbnail */}
                  <div className="relative h-44 bg-cream border-b border-border overflow-hidden">
                    <img
                      src={promo.imageUrl}
                      alt={promo.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/15 to-transparent" />

                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-pill bg-warning text-ink text-xs font-bold shadow-sm">
                        {promo.badgeText}
                      </span>
                      <span className="px-2.5 py-1 rounded-pill bg-surface/95 text-ink text-xs font-semibold shadow-sm">
                        {PROMO_KIND_LABELS[promo.kind]}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
                      <span className="font-display text-2xl tracking-tight leading-none">
                        {promo.discountLabel}
                      </span>
                      {typeof promo.pricePkr === 'number' && (
                        <div className="text-right tabular-nums">
                          <span className="font-display text-2xl leading-none">
                            {formatPKR(promo.pricePkr)}
                          </span>
                          {typeof promo.originalPricePkr === 'number' &&
                            promo.originalPricePkr > promo.pricePkr && (
                              <span className="block text-xs line-through text-white/75">
                                {formatPKR(promo.originalPricePkr)}
                              </span>
                            )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-2xl text-ink tracking-tight uppercase leading-tight">
                        {promo.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(promo.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-pill text-xs font-bold border shrink-0 transition-colors cursor-pointer ${
                          promo.isActive
                            ? 'bg-emerald-50 text-success border-success/30'
                            : 'bg-cream text-muted border-border'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{promo.isActive ? 'Active' : 'Paused'}</span>
                      </button>
                    </div>

                    <p className="text-sm text-body line-clamp-2">{promo.subtitle}</p>

                    <p className="text-xs font-medium text-muted pt-1">
                      Placement:{' '}
                      <span className="font-semibold text-ink">
                        {promo.placementLabel}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="px-5 py-3.5 bg-cream/60 border-t border-border flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewPromo(promo)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Preview</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(promo)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemovingPromo(promo)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-primary-soft text-primary-dark border border-primary/20 text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </AdminCard>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Promotion Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingPromoId ? 'Edit Promotion' : 'Add Promotion'}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-promo-form" variant="primary" size="sm">
              {editingPromoId ? 'Save Promotion' : 'Create Promotion'}
            </Button>
          </div>
        }
      >
        <form id="admin-promo-form" onSubmit={handleSavePromotion} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Promotion Type"
              value={formState.kind}
              onChange={(e) =>
                setFormState((prev) => ({
                  ...prev,
                  kind: e.target.value as AdminPromotionKind,
                }))
              }
              options={[
                { value: 'deal', label: 'Promotional Deal' },
                { value: 'discount', label: 'Discount Offer' },
                { value: 'combo', label: 'Combo Offer' },
                { value: 'banner', label: 'Promotional Banner' },
                { value: 'homepage', label: 'Homepage Content' },
              ]}
            />

            <Input
              label="Title"
              placeholder="e.g. Weekend Pizza Feast"
              value={formState.title}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, title: e.target.value }));
                setFormError(null);
              }}
            />
          </div>

          <Textarea
            label="Description / Subtitle"
            rows={2}
            placeholder="Describe what is included in this offer or banner..."
            value={formState.subtitle}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, subtitle: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Badge Text"
              placeholder="e.g. Hot Deal"
              value={formState.badgeText}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, badgeText: e.target.value }))
              }
            />
            <Input
              label="Offer Highlight"
              placeholder="e.g. 20% OFF or Save Rs. 210"
              value={formState.discountLabel}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, discountLabel: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Input
              label="Deal Price (Rs.)"
              type="number"
              min={1}
              placeholder="Optional"
              value={formState.pricePkr}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, pricePkr: e.target.value }));
                setFormError(null);
              }}
            />
            <Input
              label="Original Price (Rs.)"
              type="number"
              min={1}
              placeholder="Optional"
              value={formState.originalPricePkr}
              onChange={(e) => {
                setFormState((prev) => ({
                  ...prev,
                  originalPricePkr: e.target.value,
                }));
                setFormError(null);
              }}
            />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-ink">Status</span>
              <Toggle
                value={formState.isActive ? 'active' : 'paused'}
                onChange={(val) =>
                  setFormState((prev) => ({ ...prev, isActive: val === 'active' }))
                }
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'paused', label: 'Paused' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Placement Area"
              placeholder="e.g. Homepage Hero Spotlight"
              value={formState.placementLabel}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, placementLabel: e.target.value }))
              }
            />
            <Input
              label="Button Label"
              placeholder="e.g. Order Deal"
              value={formState.ctaLabel}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, ctaLabel: e.target.value }))
              }
            />
          </div>

          {/* Image Upload Preview */}
          <div className="p-4 rounded-card bg-cream/65 border border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-ink">Banner / Offer Image</span>
              <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer">
                <ImagePlus className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={formState.imageUrl}
                alt="Promotion preview"
                className="w-28 h-20 rounded-input object-cover border border-border bg-surface shrink-0"
              />
              <div className="flex-1">
                <Select
                  label="Or Choose Existing Image"
                  value={
                    ADMIN_IMAGE_PRESETS.some((p) => p.url === formState.imageUrl)
                      ? formState.imageUrl
                      : ''
                  }
                  placeholder="Custom uploaded image"
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  options={ADMIN_IMAGE_PRESETS.map((preset) => ({
                    value: preset.url,
                    label: preset.label,
                  }))}
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Live Storefront Preview Modal */}
      <Modal
        open={Boolean(previewPromo)}
        onClose={() => setPreviewPromo(null)}
        title="Storefront Promotion Preview"
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPreviewPromo(null)}
            >
              Close Preview
            </Button>
          </div>
        }
      >
        {previewPromo && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                Placement:{' '}
                <strong className="text-ink">{previewPromo.placementLabel}</strong>
              </span>
              <span>{PROMO_KIND_LABELS[previewPromo.kind]}</span>
            </div>

            <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-primary via-primary to-primary-dark text-on-primary p-6 shadow-card-hover">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                <div className="sm:col-span-7 space-y-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-warning text-ink text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{previewPromo.badgeText}</span>
                  </span>

                  <h3 className="font-display text-3xl sm:text-4xl text-white uppercase tracking-tight leading-none">
                    {previewPromo.title}
                  </h3>

                  <p className="text-sm text-white/90">{previewPromo.subtitle}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-pill bg-surface text-primary text-xs font-bold shadow-sm">
                      <span>{previewPromo.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>

                    <span className="text-sm font-bold text-warning tabular-nums">
                      {previewPromo.discountLabel}
                      {typeof previewPromo.pricePkr === 'number' &&
                        ` · ${formatPKR(previewPromo.pricePkr)}`}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <img
                    src={previewPromo.imageUrl}
                    alt={previewPromo.title}
                    className="w-full h-40 object-cover rounded-2xl border-2 border-white/25 shadow-card"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Remove Promotion Confirmation Modal */}
      <Modal
        open={Boolean(removingPromo)}
        onClose={() => setRemovingPromo(null)}
        title="Remove Promotion"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRemovingPromo(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmRemove}>
              Remove
            </Button>
          </div>
        }
      >
        {removingPromo && (
          <p className="text-sm text-body">
            Remove{' '}
            <span className="font-bold text-ink">{removingPromo.title}</span> from
            active promotions?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
