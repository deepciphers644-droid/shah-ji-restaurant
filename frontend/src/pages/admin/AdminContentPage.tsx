import {
  CheckCircle2,
  Clock,
  Globe,
  ImagePlus,
  Info,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
  Toggle,
} from '../../components/ui';
import { ADMIN_IMAGE_PRESETS } from '../../data/adminOperations';
import {
  HERO_IMAGE_PRESETS,
  INITIAL_HERO_BANNERS,
  INITIAL_WEBSITE_CONTACT,
  INITIAL_WEBSITE_PROMO_BANNERS,
} from '../../data/adminRestaurantOps';
import { useToast } from '../../hooks';
import type {
  AdminHeroBanner,
  AdminWebsiteContactSettings,
  AdminWebsitePromoBanner,
} from '../../types/admin';

interface HeroFormState {
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  subtext: string;
  imageUrl: string;
  isActive: boolean;
}

interface PromoBannerFormState {
  title: string;
  subtitle: string;
  badgeText: string;
  ctaLabel: string;
  imageUrl: string;
  isActive: boolean;
}

function createEmptyHeroForm(): HeroFormState {
  return {
    eyebrow: 'NEW SEASON SPECIAL',
    headlineLine1: 'FRESH & HOT',
    headlineLine2: 'DELIVERED FAST.',
    subtext: 'Crafted daily at Shah Ji kitchens across Lahore.',
    imageUrl: HERO_IMAGE_PRESETS[0]?.url ?? '/images/hero/hero-1-1200w.webp',
    isActive: true,
  };
}

function createEmptyPromoBannerForm(): PromoBannerFormState {
  return {
    title: '',
    subtitle: '',
    badgeText: 'Special Offer',
    ctaLabel: 'Order Now',
    imageUrl: ADMIN_IMAGE_PRESETS[0]?.url ?? '/images/menu/crust-jalapeno-pizza-800w.webp',
    isActive: true,
  };
}

export function AdminContentPage() {
  const { showToast } = useToast();

  const [heroBanners, setHeroBanners] =
    useState<AdminHeroBanner[]>(INITIAL_HERO_BANNERS);
  const [promoBanners, setPromoBanners] = useState<AdminWebsitePromoBanner[]>(
    INITIAL_WEBSITE_PROMO_BANNERS,
  );
  const [contactSettings, setContactSettings] =
    useState<AdminWebsiteContactSettings>(INITIAL_WEBSITE_CONTACT);

  const [heroModalOpen, setHeroModalOpen] = useState(false);
  const [editingHeroId, setEditingHeroId] = useState<string | null>(null);
  const [heroForm, setHeroForm] = useState<HeroFormState>(createEmptyHeroForm);
  const [heroError, setHeroError] = useState<string | null>(null);

  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [promoForm, setPromoForm] = useState<PromoBannerFormState>(
    createEmptyPromoBannerForm,
  );
  const [promoError, setPromoError] = useState<string | null>(null);
  const [removingPromo, setRemovingPromo] =
    useState<AdminWebsitePromoBanner | null>(null);

  const [contactError, setContactError] = useState<string | null>(null);

  const readImageFile = (
    event: ChangeEvent<HTMLInputElement>,
    onLoad: (dataUrl: string) => void,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoad(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  /* Hero Banner Handlers */
  const openAddHeroModal = () => {
    setEditingHeroId(null);
    setHeroForm(createEmptyHeroForm());
    setHeroError(null);
    setHeroModalOpen(true);
  };

  const openEditHeroModal = (banner: AdminHeroBanner) => {
    setEditingHeroId(banner.id);
    setHeroForm({
      eyebrow: banner.eyebrow,
      headlineLine1: banner.headlineLine1,
      headlineLine2: banner.headlineLine2,
      subtext: banner.subtext,
      imageUrl: banner.imageUrl,
      isActive: banner.isActive,
    });
    setHeroError(null);
    setHeroModalOpen(true);
  };

  const handleToggleHero = (heroId: string) => {
    const target = heroBanners.find((h) => h.id === heroId);
    if (!target) return;
    setHeroBanners((prev) =>
      prev.map((h) => (h.id === heroId ? { ...h, isActive: !h.isActive } : h)),
    );
    showToast(
      `Hero banner "${target.headlineLine1}" ${target.isActive ? 'paused' : 'activated'}.`,
    );
  };

  const handleSaveHero = (event: FormEvent) => {
    event.preventDefault();
    const h1 = heroForm.headlineLine1.trim();
    const h2 = heroForm.headlineLine2.trim();
    if (!h1) {
      setHeroError('Headline Line 1 is required.');
      return;
    }

    if (editingHeroId) {
      setHeroBanners((prev) =>
        prev.map((item) =>
          item.id === editingHeroId
            ? {
                ...item,
                eyebrow: heroForm.eyebrow.trim() || 'FEATURED',
                headlineLine1: h1,
                headlineLine2: h2,
                subtext: heroForm.subtext.trim(),
                imageUrl: heroForm.imageUrl,
                isActive: heroForm.isActive,
              }
            : item,
        ),
      );
      showToast('Homepage hero banner updated.');
    } else {
      const nextHero: AdminHeroBanner = {
        id: `hero-${Date.now()}`,
        eyebrow: heroForm.eyebrow.trim() || 'FEATURED',
        headlineLine1: h1,
        headlineLine2: h2,
        subtext: heroForm.subtext.trim(),
        imageUrl: heroForm.imageUrl,
        isActive: heroForm.isActive,
      };
      setHeroBanners((prev) => [...prev, nextHero]);
      showToast('Homepage hero banner added.');
    }
    setHeroModalOpen(false);
  };

  /* Promotional Banner Handlers */
  const openAddPromoModal = () => {
    setEditingPromoId(null);
    setPromoForm(createEmptyPromoBannerForm());
    setPromoError(null);
    setPromoModalOpen(true);
  };

  const openEditPromoModal = (promo: AdminWebsitePromoBanner) => {
    setEditingPromoId(promo.id);
    setPromoForm({
      title: promo.title,
      subtitle: promo.subtitle,
      badgeText: promo.badgeText,
      ctaLabel: promo.ctaLabel,
      imageUrl: promo.imageUrl,
      isActive: promo.isActive,
    });
    setPromoError(null);
    setPromoModalOpen(true);
  };

  const handleTogglePromo = (promoId: string) => {
    const target = promoBanners.find((p) => p.id === promoId);
    if (!target) return;
    setPromoBanners((prev) =>
      prev.map((p) => (p.id === promoId ? { ...p, isActive: !p.isActive } : p)),
    );
    showToast(
      `Banner "${target.title}" ${target.isActive ? 'paused' : 'activated'}.`,
    );
  };

  const handleSavePromo = (event: FormEvent) => {
    event.preventDefault();
    const title = promoForm.title.trim();
    if (!title) {
      setPromoError('Promotional banner title is required.');
      return;
    }

    if (editingPromoId) {
      setPromoBanners((prev) =>
        prev.map((item) =>
          item.id === editingPromoId
            ? {
                ...item,
                title,
                subtitle: promoForm.subtitle.trim(),
                badgeText: promoForm.badgeText.trim() || 'Special',
                ctaLabel: promoForm.ctaLabel.trim() || 'Order Now',
                imageUrl: promoForm.imageUrl,
                isActive: promoForm.isActive,
              }
            : item,
        ),
      );
      showToast(`Promotional banner "${title}" updated.`);
    } else {
      const nextPromo: AdminWebsitePromoBanner = {
        id: `web-promo-${Date.now()}`,
        title,
        subtitle:
          promoForm.subtitle.trim() || 'Available across all Lahore branches.',
        badgeText: promoForm.badgeText.trim() || 'Special',
        ctaLabel: promoForm.ctaLabel.trim() || 'Order Now',
        imageUrl: promoForm.imageUrl,
        isActive: promoForm.isActive,
      };
      setPromoBanners((prev) => [nextPromo, ...prev]);
      showToast(`Promotional banner "${title}" added.`);
    }
    setPromoModalOpen(false);
  };

  const handleRemovePromo = () => {
    if (!removingPromo) return;
    setPromoBanners((prev) => prev.filter((p) => p.id !== removingPromo.id));
    showToast(`Promotional banner "${removingPromo.title}" removed.`);
    setRemovingPromo(null);
  };

  /* Contact & Social Form Handler */
  const handleSaveContactAndSocial = (event: FormEvent) => {
    event.preventDefault();
    if (
      !contactSettings.phone.trim() ||
      !contactSettings.whatsapp.trim() ||
      !contactSettings.email.trim() ||
      !contactSettings.openingHours.trim()
    ) {
      setContactError(
        'Phone number, WhatsApp number, email, and opening hours are required.',
      );
      return;
    }
    setContactError(null);
    showToast('Restaurant contact, hours, and social links saved.');
  };

  return (
    <AdminLayout pageTitle="Website Content">
      <div className="space-y-8">
        {/* Page Header */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
              Website Content
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
              <Info className="w-3 h-3 text-primary" aria-hidden="true" />
              <span>Demo Data · Local session only</span>
            </span>
          </div>
          <p className="text-sm text-body">
            Manage homepage hero slides, promotional storefront banners, restaurant contact numbers, opening hours, and social links.
          </p>
        </div>

        {/* Section 1: Homepage Hero Banners */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl text-ink uppercase tracking-tight leading-none">
                  Homepage Hero Banners
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Control hero slide visuals, headlines, and active visibility.
                </p>
              </div>
            </div>

            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAddHeroModal}
            >
              Add Hero Slide
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {heroBanners.map((hero) => (
              <AdminCard
                key={hero.id}
                padding="none"
                className="overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-ink overflow-hidden">
                    <img
                      src={hero.imageUrl}
                      alt={`${hero.headlineLine1} ${hero.headlineLine2}`}
                      className="w-full h-full object-cover opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent" />
                    <div className="absolute top-3 right-3">
                      <button
                        type="button"
                        onClick={() => handleToggleHero(hero.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-pill text-xs font-bold border shadow-sm cursor-pointer ${
                          hero.isActive
                            ? 'bg-emerald-50 text-success border-success/30'
                            : 'bg-surface text-muted border-border'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{hero.isActive ? 'Active' : 'Paused'}</span>
                      </button>
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 text-white space-y-1">
                      <p className="text-[11px] font-bold tracking-wider uppercase text-warning">
                        {hero.eyebrow}
                      </p>
                      <h3 className="font-display text-2xl leading-none uppercase">
                        {hero.headlineLine1}{' '}
                        <span className="text-warning">{hero.headlineLine2}</span>
                      </h3>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-body line-clamp-2">{hero.subtext}</p>
                  </div>
                </div>

                <div className="px-4 py-3 bg-cream/60 border-t border-border flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => openEditHeroModal(hero)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Slide</span>
                  </button>
                </div>
              </AdminCard>
            ))}
          </div>
        </section>

        {/* Section 2: Promotional Banners */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-warning-soft text-amber-800 inline-flex items-center justify-center">
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl text-ink uppercase tracking-tight leading-none">
                  Promotional Banners
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Highlight seasonal deals and combo offers on the storefront.
                </p>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAddPromoModal}
            >
              Add Promo Banner
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {promoBanners.map((banner) => (
              <AdminCard
                key={banner.id}
                padding="none"
                className="overflow-hidden flex flex-col sm:flex-row"
              >
                <div className="sm:w-44 h-40 sm:h-auto bg-cream shrink-0 relative">
                  <img
                    src={banner.imageUrl}
                    alt={banner.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-pill bg-warning text-ink text-[11px] font-bold">
                    {banner.badgeText}
                  </span>
                </div>

                <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-xl text-ink uppercase tracking-tight leading-tight">
                        {banner.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleTogglePromo(banner.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill text-[11px] font-bold border shrink-0 cursor-pointer ${
                          banner.isActive
                            ? 'bg-emerald-50 text-success border-success/30'
                            : 'bg-cream text-muted border-border'
                        }`}
                      >
                        {banner.isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>
                    <p className="text-xs text-body line-clamp-2">{banner.subtitle}</p>
                    <p className="text-xs font-semibold text-primary">
                      Button: {banner.ctaLabel}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/75">
                    <button
                      type="button"
                      onClick={() => openEditPromoModal(banner)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemovingPromo(banner)}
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
        </section>

        {/* Section 3 & 4: Contact Info, Opening Hours & Social Media Links */}
        <form onSubmit={handleSaveContactAndSocial} className="space-y-5">
          {contactError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {contactError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Restaurant Contact & Hours */}
            <AdminCard padding="md" className="space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-border">
                <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                  <Phone className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                    Contact & Opening Hours
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Displayed in website header, footer, and contact page.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Restaurant Phone Number"
                  placeholder="042-35301122"
                  leftIcon={<Phone className="w-4 h-4" />}
                  value={contactSettings.phone}
                  onChange={(e) => {
                    setContactSettings((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }));
                    setContactError(null);
                  }}
                />
                <Input
                  label="WhatsApp Number"
                  placeholder="0300-8451122"
                  leftIcon={<MessageCircle className="w-4 h-4" />}
                  value={contactSettings.whatsapp}
                  onChange={(e) => {
                    setContactSettings((prev) => ({
                      ...prev,
                      whatsapp: e.target.value,
                    }));
                    setContactError(null);
                  }}
                />
              </div>

              <Input
                label="Support Email"
                type="email"
                placeholder="orders@shahji.pk"
                leftIcon={<Mail className="w-4 h-4" />}
                value={contactSettings.email}
                onChange={(e) => {
                  setContactSettings((prev) => ({
                    ...prev,
                    email: e.target.value,
                  }));
                  setContactError(null);
                }}
              />

              <Input
                label="Opening Hours"
                placeholder="Mon–Sun: 12:00 PM – 02:00 AM"
                leftIcon={<Clock className="w-4 h-4" />}
                value={contactSettings.openingHours}
                onChange={(e) => {
                  setContactSettings((prev) => ({
                    ...prev,
                    openingHours: e.target.value,
                  }));
                  setContactError(null);
                }}
              />
            </AdminCard>

            {/* Social Media Links */}
            <AdminCard padding="md" className="space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-border">
                <span className="w-8 h-8 rounded-full bg-warning-soft text-amber-800 inline-flex items-center justify-center">
                  <Globe className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-xl text-ink uppercase tracking-tight leading-none">
                    Social Media Links
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Official Shah Ji social profiles linked in the storefront footer.
                  </p>
                </div>
              </div>

              <Input
                label="Instagram URL"
                placeholder="https://instagram.com/..."
                value={contactSettings.instagramUrl}
                onChange={(e) =>
                  setContactSettings((prev) => ({
                    ...prev,
                    instagramUrl: e.target.value,
                  }))
                }
              />

              <Input
                label="Facebook URL"
                placeholder="https://facebook.com/..."
                value={contactSettings.facebookUrl}
                onChange={(e) =>
                  setContactSettings((prev) => ({
                    ...prev,
                    facebookUrl: e.target.value,
                  }))
                }
              />

              <Input
                label="TikTok URL"
                placeholder="https://tiktok.com/@..."
                value={contactSettings.tiktokUrl}
                onChange={(e) =>
                  setContactSettings((prev) => ({
                    ...prev,
                    tiktokUrl: e.target.value,
                  }))
                }
              />
            </AdminCard>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<Save className="w-4 h-4" />}
            >
              Save Contact & Social Settings
            </Button>
          </div>
        </form>
      </div>

      {/* Add / Edit Hero Banner Modal */}
      <Modal
        open={heroModalOpen}
        onClose={() => setHeroModalOpen(false)}
        title={editingHeroId ? 'Edit Hero Banner' : 'Add Hero Banner'}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setHeroModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="admin-hero-form" variant="primary" size="sm">
              {editingHeroId ? 'Save Slide' : 'Add Slide'}
            </Button>
          </div>
        }
      >
        <form id="admin-hero-form" onSubmit={handleSaveHero} className="space-y-4">
          {heroError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {heroError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Eyebrow Label"
              placeholder="e.g. LAHORE'S FAVOURITE"
              value={heroForm.eyebrow}
              onChange={(e) =>
                setHeroForm((prev) => ({ ...prev, eyebrow: e.target.value }))
              }
            />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-ink">Visibility</span>
              <Toggle
                value={heroForm.isActive ? 'active' : 'paused'}
                onChange={(val) =>
                  setHeroForm((prev) => ({ ...prev, isActive: val === 'active' }))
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
              label="Headline Line 1"
              placeholder="e.g. HOT, CHEESY &"
              value={heroForm.headlineLine1}
              onChange={(e) => {
                setHeroForm((prev) => ({
                  ...prev,
                  headlineLine1: e.target.value,
                }));
                setHeroError(null);
              }}
            />
            <Input
              label="Headline Line 2 (Highlighted)"
              placeholder="e.g. DELIVERED FAST."
              value={heroForm.headlineLine2}
              onChange={(e) =>
                setHeroForm((prev) => ({
                  ...prev,
                  headlineLine2: e.target.value,
                }))
              }
            />
          </div>

          <Textarea
            label="Subtext"
            rows={2}
            value={heroForm.subtext}
            onChange={(e) =>
              setHeroForm((prev) => ({ ...prev, subtext: e.target.value }))
            }
          />

          <div className="p-4 rounded-card bg-cream/65 border border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-ink">Hero Image Preview</span>
              <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer">
                <ImagePlus className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    readImageFile(e, (url) =>
                      setHeroForm((prev) => ({ ...prev, imageUrl: url })),
                    )
                  }
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={heroForm.imageUrl}
                alt="Hero slide preview"
                className="w-32 h-20 rounded-input object-cover border border-border bg-surface shrink-0"
              />
              <div className="flex-1">
                <Select
                  label="Or Select Existing Hero Image"
                  value={
                    HERO_IMAGE_PRESETS.some((p) => p.url === heroForm.imageUrl)
                      ? heroForm.imageUrl
                      : ''
                  }
                  placeholder="Custom uploaded image"
                  onChange={(e) =>
                    setHeroForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  options={HERO_IMAGE_PRESETS.map((p) => ({
                    value: p.url,
                    label: p.label,
                  }))}
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Promotional Banner Modal */}
      <Modal
        open={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        title={editingPromoId ? 'Edit Promotional Banner' : 'Add Promotional Banner'}
        maxWidthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPromoModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="admin-web-promo-form" variant="primary" size="sm">
              {editingPromoId ? 'Save Banner' : 'Add Banner'}
            </Button>
          </div>
        }
      >
        <form id="admin-web-promo-form" onSubmit={handleSavePromo} className="space-y-4">
          {promoError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {promoError}
            </div>
          )}

          <Input
            label="Banner Title"
            placeholder="e.g. Double Maza Pizza Week"
            value={promoForm.title}
            onChange={(e) => {
              setPromoForm((prev) => ({ ...prev, title: e.target.value }));
              setPromoError(null);
            }}
          />

          <Textarea
            label="Subtitle"
            rows={2}
            value={promoForm.subtitle}
            onChange={(e) =>
              setPromoForm((prev) => ({ ...prev, subtitle: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Input
              label="Badge Text"
              value={promoForm.badgeText}
              onChange={(e) =>
                setPromoForm((prev) => ({ ...prev, badgeText: e.target.value }))
              }
            />
            <Input
              label="Button Label"
              value={promoForm.ctaLabel}
              onChange={(e) =>
                setPromoForm((prev) => ({ ...prev, ctaLabel: e.target.value }))
              }
            />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-ink">Status</span>
              <Toggle
                value={promoForm.isActive ? 'active' : 'paused'}
                onChange={(val) =>
                  setPromoForm((prev) => ({ ...prev, isActive: val === 'active' }))
                }
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'paused', label: 'Paused' },
                ]}
              />
            </div>
          </div>

          <div className="p-4 rounded-card bg-cream/65 border border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-ink">Banner Image Preview</span>
              <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer">
                <ImagePlus className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    readImageFile(e, (url) =>
                      setPromoForm((prev) => ({ ...prev, imageUrl: url })),
                    )
                  }
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={promoForm.imageUrl}
                alt="Promo banner preview"
                className="w-28 h-20 rounded-input object-cover border border-border bg-surface shrink-0"
              />
              <div className="flex-1">
                <Select
                  label="Or Select Existing Image"
                  value={
                    ADMIN_IMAGE_PRESETS.some((p) => p.url === promoForm.imageUrl)
                      ? promoForm.imageUrl
                      : ''
                  }
                  placeholder="Custom uploaded image"
                  onChange={(e) =>
                    setPromoForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  options={ADMIN_IMAGE_PRESETS.map((p) => ({
                    value: p.url,
                    label: p.label,
                  }))}
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Remove Promo Banner Modal */}
      <Modal
        open={Boolean(removingPromo)}
        onClose={() => setRemovingPromo(null)}
        title="Remove Promotional Banner"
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
            <Button variant="primary" size="sm" onClick={handleRemovePromo}>
              Remove
            </Button>
          </div>
        }
      >
        {removingPromo && (
          <p className="text-sm text-body">
            Remove{' '}
            <span className="font-bold text-ink">{removingPromo.title}</span> from
            promotional banners?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
