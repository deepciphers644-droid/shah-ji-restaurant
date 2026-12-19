import {
  CheckCircle2,
  ImagePlus,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
  Toggle,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import {
  ADMIN_IMAGE_PRESETS,
  INITIAL_ADMIN_CATEGORIES,
  INITIAL_ADMIN_PRODUCTS,
} from '../../data/adminOperations';
import { useToast } from '../../hooks';
import { apiRequest } from '../../lib/apiClient';
import { invalidateCatalogCache } from '../../services/menuService';
import type { OptionGroup } from '../../types';
import type { AdminProduct } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

type AvailabilityFilter = 'all' | 'available' | 'unavailable';

interface ProductFormState {
  name: string;
  description: string;
  categorySlug: string;
  basePrice: string;
  discountPrice: string;
  imageUrl: string;
  available: boolean;
  optionGroups: OptionGroup[];
}

function createEmptyProductForm(defaultCategorySlug: string): ProductFormState {
  return {
    name: '',
    description: '',
    categorySlug: defaultCategorySlug,
    basePrice: '',
    discountPrice: '',
    imageUrl: ADMIN_IMAGE_PRESETS[0].url,
    available: true,
    optionGroups: [],
  };
}

export function AdminMenuPage() {
  const { showToast } = useToast();
  const { isAuthenticated, user } = useAuth();
  const canSync = isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'STAFF');

  const [products, setProducts] = useState<AdminProduct[]>(INITIAL_ADMIN_PRODUCTS);

  useEffect(() => {
    if (!canSync) return;
    void apiRequest<AdminProduct[]>('/api/admin/products')
      .then((rows) => {
        if (Array.isArray(rows) && rows.length) setProducts(rows);
      })
      .catch(() => {
        // Keep current list on transient error
      });
  }, [canSync]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formState, setFormState] = useState<ProductFormState>(() =>
    createEmptyProductForm(INITIAL_ADMIN_CATEGORIES[0]?.slug ?? 'regular-pizza'),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<AdminProduct | null>(null);

  const categoryNameBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of INITIAL_ADMIN_CATEGORIES) {
      map.set(cat.slug, cat.name);
    }
    return map;
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (categoryFilter !== 'all' && item.categorySlug !== categoryFilter) {
        return false;
      }
      if (availabilityFilter === 'available' && !item.available) return false;
      if (availabilityFilter === 'unavailable' && item.available) return false;
      if (q) {
        const nameMatch = item.name.toLowerCase().includes(q);
        const descMatch = item.description.toLowerCase().includes(q);
        const catMatch = (categoryNameBySlug.get(item.categorySlug) ?? '')
          .toLowerCase()
          .includes(q);
        if (!nameMatch && !descMatch && !catMatch) return false;
      }
      return true;
    });
  }, [products, categoryFilter, availabilityFilter, searchQuery, categoryNameBySlug]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== 'all' ||
    availabilityFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setAvailabilityFilter('all');
  };

  const openAddModal = () => {
    setEditingProductId(null);
    setFormState(
      createEmptyProductForm(INITIAL_ADMIN_CATEGORIES[0]?.slug ?? 'regular-pizza'),
    );
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (product: AdminProduct) => {
    setEditingProductId(product.id);
    setFormState({
      name: product.name,
      description: product.description,
      categorySlug: product.categorySlug,
      basePrice: String(product.basePrice),
      discountPrice:
        typeof product.discountPrice === 'number' ? String(product.discountPrice) : '',
      imageUrl: product.imageUrl,
      available: product.available,
      optionGroups: product.optionGroups.map((g) => ({
        ...g,
        options: g.options.map((o) => ({ ...o })),
      })),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleToggleAvailability = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const nextAvailable = !target.available;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, available: nextAvailable } : p,
      ),
    );
    if (canSync) {
      void apiRequest(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ available: nextAvailable }),
      })
        .then(() => invalidateCatalogCache())
        .catch(() => showToast('Could not sync availability to server.', 'error'));
    }
    showToast(
      `${target.name} marked as ${nextAvailable ? 'Available' : 'Unavailable'}.`,
    );
  };

  const handleImageFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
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

  const handleAddOptionGroup = (kind: 'options' | 'addons' = 'options') => {
    const nextGroup: OptionGroup =
      kind === 'addons'
        ? {
            id: `addon-${Date.now()}`,
            name: 'Add-ons',
            type: 'multiple',
            required: false,
            options: [
              { id: `choice-${Date.now()}`, name: 'Extra Cheese', priceDelta: 120 },
            ],
          }
        : {
            id: `opt-${Date.now()}`,
            name: 'Size / Flavour',
            type: 'single',
            required: false,
            options: [{ id: `choice-${Date.now()}`, name: 'Regular', priceDelta: 0 }],
          };
    setFormState((prev) => ({
      ...prev,
      optionGroups: [...prev.optionGroups, nextGroup],
    }));
  };

  const handleRemoveOptionGroup = (groupId: string) => {
    setFormState((prev) => ({
      ...prev,
      optionGroups: prev.optionGroups.filter((g) => g.id !== groupId),
    }));
  };

  const handleUpdateGroupField = (
    groupId: string,
    patch: Partial<Pick<OptionGroup, 'name' | 'type' | 'required'>>,
  ) => {
    setFormState((prev) => ({
      ...prev,
      optionGroups: prev.optionGroups.map((g) =>
        g.id === groupId ? { ...g, ...patch } : g,
      ),
    }));
  };

  const handleAddChoice = (groupId: string) => {
    setFormState((prev) => ({
      ...prev,
      optionGroups: prev.optionGroups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              options: [
                ...g.options,
                { id: `choice-${Date.now()}`, name: '', priceDelta: 0 },
              ],
            }
          : g,
      ),
    }));
  };

  const handleUpdateChoice = (
    groupId: string,
    choiceId: string,
    patch: { name?: string; priceDelta?: number },
  ) => {
    setFormState((prev) => ({
      ...prev,
      optionGroups: prev.optionGroups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              options: g.options.map((c) =>
                c.id === choiceId ? { ...c, ...patch } : c,
              ),
            }
          : g,
      ),
    }));
  };

  const handleRemoveChoice = (groupId: string, choiceId: string) => {
    setFormState((prev) => ({
      ...prev,
      optionGroups: prev.optionGroups.map((g) =>
        g.id === groupId
          ? { ...g, options: g.options.filter((c) => c.id !== choiceId) }
          : g,
      ),
    }));
  };

  const handleSaveProduct = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = formState.name.trim();
    const parsedPrice = Number(formState.basePrice);
    const hasDiscount = formState.discountPrice.trim() !== '';
    const parsedDiscount = hasDiscount ? Number(formState.discountPrice) : undefined;

    if (!trimmedName) {
      setFormError('Product name is required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Please enter a valid price greater than 0.');
      return;
    }
    if (
      hasDiscount &&
      (typeof parsedDiscount !== 'number' ||
        !Number.isFinite(parsedDiscount) ||
        parsedDiscount <= 0 ||
        parsedDiscount >= parsedPrice)
    ) {
      setFormError('Discount price must be greater than 0 and less than regular price.');
      return;
    }

    const sanitizedGroups = formState.optionGroups
      .map((group) => ({
        ...group,
        name: group.name.trim() || 'Option Group',
        options: group.options.filter((opt) => opt.name.trim().length > 0),
      }))
      .filter((group) => group.options.length > 0);

    if (editingProductId) {
      const updatedFields = {
        name: trimmedName,
        description: formState.description.trim(),
        categorySlug: formState.categorySlug,
        basePrice: Math.round(parsedPrice),
        discountPrice:
          typeof parsedDiscount === 'number'
            ? Math.round(parsedDiscount)
            : null,
        imageUrl: formState.imageUrl,
        available: formState.available,
        optionGroups: sanitizedGroups,
      };
      setProducts((prev) =>
        prev.map((item) =>
          item.id === editingProductId
            ? {
                ...item,
                ...updatedFields,
                discountPrice:
                  typeof parsedDiscount === 'number'
                    ? Math.round(parsedDiscount)
                    : undefined,
              }
            : item,
        ),
      );
      if (canSync) {
        void apiRequest(`/api/admin/products/${editingProductId}`, {
          method: 'PATCH',
          body: JSON.stringify(updatedFields),
        })
          .then(() => invalidateCatalogCache())
          .catch(() => showToast('Could not sync product update to server.', 'error'));
      }
      showToast(`${trimmedName} updated.`);
    } else {
      const newProduct: AdminProduct = {
        id: `prod-custom-${Date.now()}`,
        categorySlug: formState.categorySlug,
        name: trimmedName,
        description: formState.description.trim() || 'Freshly prepared at Shah Ji.',
        basePrice: Math.round(parsedPrice),
        discountPrice:
          typeof parsedDiscount === 'number'
            ? Math.round(parsedDiscount)
            : undefined,
        imageUrl: formState.imageUrl,
        available: formState.available,
        optionGroups: sanitizedGroups,
      };
      setProducts((prev) => [newProduct, ...prev]);
      if (canSync) {
        void apiRequest<AdminProduct>('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify({
            ...newProduct,
            discountPrice: newProduct.discountPrice ?? null,
          }),
        })
          .then((saved) => {
            invalidateCatalogCache();
            setProducts((prev) =>
              prev.map((p) => (p.id === newProduct.id ? saved : p)),
            );
          })
          .catch(() => showToast('Could not save product to server.', 'error'));
      }
      showToast(`${trimmedName} added to menu.`);
    }

    setFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deletingProduct) return;
    const targetId = deletingProduct.id;
    setProducts((prev) => prev.filter((p) => p.id !== targetId));
    if (canSync) {
      void apiRequest(`/api/admin/products/${targetId}`, { method: 'DELETE' })
        .then(() => invalidateCatalogCache())
        .catch(() => showToast('Could not delete product on server.', 'error'));
    }
    showToast(`${deletingProduct.name} removed from menu.`);
    setDeletingProduct(null);
  };

  return (
    <AdminLayout
      pageTitle="Menu Management"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search menu items..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Menu Management
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>{canSync ? 'Live Sync · Updates storefront instantly' : 'Sign in to sync live'}</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Add, edit, price, and control availability for Shah Ji menu items and add-ons.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddModal}
          >
            Add Product
          </Button>
        </div>

        {/* Search & Filters */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
            <div className="lg:col-span-5 space-y-1.5">
              <label htmlFor="menu-search" className="block text-xs font-bold text-ink">
                Search Products
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="menu-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by product name or ingredient..."
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <Select
                label="Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Categories' },
                  ...INITIAL_ADMIN_CATEGORIES.map((cat) => ({
                    value: cat.slug,
                    label: cat.name,
                  })),
                ]}
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                label="Availability"
                value={availabilityFilter}
                onChange={(e) =>
                  setAvailabilityFilter(e.target.value as AvailabilityFilter)
                }
                options={[
                  { value: 'all', label: 'All Items' },
                  { value: 'available', label: 'Available' },
                  { value: 'unavailable', label: 'Unavailable' },
                ]}
              />
            </div>

            <div className="lg:col-span-2">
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

        {/* Menu Table */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Menu Items
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {filteredProducts.length} of {products.length} items
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-base font-bold text-ink">No menu items found</p>
              <p className="text-sm text-muted">
                Try clearing filters or add a new product to the menu.
              </p>
              <div className="flex items-center justify-center gap-3">
                {hasActiveFilters && (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Clear Filters
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={openAddModal}>
                  Add Product
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Price</th>
                    <th className="py-3.5 px-4 text-right">Discount Price</th>
                    <th className="py-3.5 px-4">Availability</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-cream/45 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[240px]">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            width={52}
                            height={52}
                            className="w-12 h-12 rounded-xl object-cover border border-border shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-ink truncate">{product.name}</p>
                            <p className="text-xs text-muted line-clamp-1">
                              {product.description}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-body whitespace-nowrap">
                        {categoryNameBySlug.get(product.categorySlug) ??
                          product.categorySlug}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-ink tabular-nums whitespace-nowrap">
                        {formatPKR(product.basePrice)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                        {typeof product.discountPrice === 'number' ? (
                          <span className="font-bold text-primary">
                            {formatPKR(product.discountPrice)}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(product.id)}
                          aria-label={`Toggle availability for ${product.name}`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-bold border transition-colors cursor-pointer ${
                            product.available
                              ? 'bg-emerald-50 text-success border-success/30 hover:bg-emerald-100'
                              : 'bg-red-50 text-danger border-danger/25 hover:bg-red-100'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{product.available ? 'Available' : 'Unavailable'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(product)}
                            aria-label={`Delete ${product.name}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-primary-soft text-primary-dark border border-primary/20 text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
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

      {/* Add / Edit Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProductId ? 'Edit Product' : 'Add New Product'}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-product-form" variant="primary" size="sm">
              {editingProductId ? 'Save Changes' : 'Add Product'}
            </Button>
          </div>
        }
      >
        <form id="admin-product-form" onSubmit={handleSaveProduct} className="space-y-5">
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
              label="Product Name"
              placeholder="e.g. Shah Ji Special Crunch"
              value={formState.name}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, name: e.target.value }));
                setFormError(null);
              }}
            />

            <Select
              label="Category"
              value={formState.categorySlug}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, categorySlug: e.target.value }))
              }
              options={INITIAL_ADMIN_CATEGORIES.map((cat) => ({
                value: cat.slug,
                label: cat.name,
              }))}
            />
          </div>

          <Textarea
            label="Description"
            placeholder="Describe ingredients, portion size, or serving details..."
            rows={2}
            value={formState.description}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, description: e.target.value }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Input
              label="Price (Rs.)"
              type="number"
              min={1}
              placeholder="550"
              value={formState.basePrice}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, basePrice: e.target.value }));
                setFormError(null);
              }}
            />

            <Input
              label="Discount Price (Rs.)"
              type="number"
              min={1}
              placeholder="Optional"
              value={formState.discountPrice}
              onChange={(e) => {
                setFormState((prev) => ({ ...prev, discountPrice: e.target.value }));
                setFormError(null);
              }}
            />

            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-ink">Availability</span>
              <Toggle
                value={formState.available ? 'available' : 'unavailable'}
                onChange={(val) =>
                  setFormState((prev) => ({
                    ...prev,
                    available: val === 'available',
                  }))
                }
                options={[
                  { value: 'available', label: 'Available' },
                  { value: 'unavailable', label: 'Off' },
                ]}
              />
            </div>
          </div>

          {/* Image Upload Preview & Quick Presets */}
          <div className="p-4 rounded-card bg-cream/65 border border-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">Product Image Preview</p>
                <p className="text-xs text-muted">
                  Upload a local image file or pick an existing menu photo.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer shrink-0">
                <ImagePlus className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <img
                src={formState.imageUrl}
                alt="Product preview"
                className="w-28 h-20 rounded-input object-cover border border-border bg-surface shrink-0"
              />
              <div className="flex-1 w-full">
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

          {/* Product Options & Add-ons Builder */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">Product Options & Add-ons</p>
                <p className="text-xs text-muted">
                  Configure sizes, flavours, or paid extras for this item.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => handleAddOptionGroup('options')}
                >
                  Add Options
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => handleAddOptionGroup('addons')}
                >
                  Add Add-ons
                </Button>
              </div>
            </div>

            {formState.optionGroups.length === 0 ? (
              <p className="text-xs text-muted bg-cream/50 border border-dashed border-border rounded-input p-3.5 text-center">
                No option groups configured. Customers can add this item directly.
              </p>
            ) : (
              <div className="space-y-3">
                {formState.optionGroups.map((group) => (
                  <div
                    key={group.id}
                    className="p-3.5 rounded-card border border-border bg-cream/40 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          value={group.name}
                          onChange={(e) =>
                            handleUpdateGroupField(group.id, { name: e.target.value })
                          }
                          placeholder="Group name (e.g. Size)"
                          aria-label="Option group name"
                          className="w-full h-10 bg-surface border border-border rounded-input px-3 text-sm text-ink focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <select
                          value={group.type}
                          onChange={(e) =>
                            handleUpdateGroupField(group.id, {
                              type: e.target.value as 'single' | 'multiple',
                            })
                          }
                          aria-label="Selection type"
                          className="w-full h-10 bg-surface border border-border rounded-input px-2.5 text-xs font-semibold text-ink focus:outline-none focus:border-primary"
                        >
                          <option value="single">Single Choice</option>
                          <option value="multiple">Multiple Add-ons</option>
                        </select>
                      </div>
                      <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                        <input
                          type="checkbox"
                          checked={group.required}
                          onChange={(e) =>
                            handleUpdateGroupField(group.id, {
                              required: e.target.checked,
                            })
                          }
                          className="w-4 h-4 accent-primary"
                        />
                        <span>Required</span>
                      </label>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveOptionGroup(group.id)}
                          aria-label={`Remove ${group.name}`}
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-danger hover:bg-primary-soft cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 pl-1">
                      {group.options.map((choice) => (
                        <div key={choice.id} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={choice.name}
                            onChange={(e) =>
                              handleUpdateChoice(group.id, choice.id, {
                                name: e.target.value,
                              })
                            }
                            placeholder="Choice name (e.g. Large 13&quot;)"
                            aria-label="Option choice name"
                            className="flex-1 h-9 bg-surface border border-border rounded-input px-3 text-xs text-ink focus:outline-none focus:border-primary"
                          />
                          <input
                            type="number"
                            value={choice.priceDelta}
                            onChange={(e) =>
                              handleUpdateChoice(group.id, choice.id, {
                                priceDelta: Number(e.target.value) || 0,
                              })
                            }
                            placeholder="+Rs."
                            aria-label="Option price delta"
                            className="w-24 h-9 bg-surface border border-border rounded-input px-2.5 text-xs text-ink tabular-nums focus:outline-none focus:border-primary"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveChoice(group.id, choice.id)}
                            aria-label="Remove choice"
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-muted hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => handleAddChoice(group.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer pt-1"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add Choice</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        title="Delete Product"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeletingProduct(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmDelete}>
              Delete Item
            </Button>
          </div>
        }
      >
        {deletingProduct && (
          <p className="text-sm text-body">
            Are you sure you want to remove{' '}
            <span className="font-bold text-ink">{deletingProduct.name}</span> from the
            demo menu list?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
