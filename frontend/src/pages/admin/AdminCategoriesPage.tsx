import {
  CheckCircle2,
  Grid2X2,
  ImagePlus,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
  Toggle,
} from '../../components/ui';
import {
  ADMIN_IMAGE_PRESETS,
  INITIAL_ADMIN_CATEGORIES,
  INITIAL_ADMIN_PRODUCTS,
} from '../../data/adminOperations';
import { useToast } from '../../hooks';
import type { AdminCategory } from '../../types/admin';

type CategoryStatusFilter = 'all' | 'active' | 'inactive';

interface CategoryFormState {
  name: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function AdminCategoriesPage() {
  const { showToast } = useToast();

  const [categories, setCategories] = useState<AdminCategory[]>(INITIAL_ADMIN_CATEGORIES);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [formState, setFormState] = useState<CategoryFormState>({
    name: '',
    description: '',
    imageUrl: ADMIN_IMAGE_PRESETS[0].url,
    isActive: true,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<AdminCategory | null>(null);

  const productCountBySlug = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of INITIAL_ADMIN_PRODUCTS) {
      counts.set(product.categorySlug, (counts.get(product.categorySlug) ?? 0) + 1);
    }
    return counts;
  }, []);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories.filter((cat) => {
      if (statusFilter === 'active' && !cat.isActive) return false;
      if (statusFilter === 'inactive' && cat.isActive) return false;
      if (
        q &&
        !cat.name.toLowerCase().includes(q) &&
        !cat.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [categories, searchQuery, statusFilter]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
  };

  const openAddModal = () => {
    setEditingCategoryId(null);
    setFormState({
      name: '',
      description: '',
      imageUrl: ADMIN_IMAGE_PRESETS[0].url,
      isActive: true,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (cat: AdminCategory) => {
    setEditingCategoryId(cat.id);
    setFormState({
      name: cat.name,
      description: cat.description,
      imageUrl: cat.imageUrl,
      isActive: cat.isActive,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleToggleStatus = (categoryId: string) => {
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, isActive: !c.isActive } : c)),
    );
    showToast(
      `${target.name} marked as ${target.isActive ? 'Inactive' : 'Active'}.`,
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

  const handleSaveCategory = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = formState.name.trim();
    if (!trimmedName) {
      setFormError('Category name is required.');
      return;
    }

    if (editingCategoryId) {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === editingCategoryId
            ? {
                ...c,
                name: trimmedName,
                description: formState.description.trim(),
                imageUrl: formState.imageUrl,
                isActive: formState.isActive,
              }
            : c,
        ),
      );
      showToast(`${trimmedName} updated.`);
    } else {
      const baseSlug = slugify(trimmedName) || `category-${Date.now()}`;
      const uniqueSlug = categories.some((c) => c.slug === baseSlug)
        ? `${baseSlug}-${Date.now()}`
        : baseSlug;
      const newCategory: AdminCategory = {
        id: `cat-custom-${Date.now()}`,
        slug: uniqueSlug,
        name: trimmedName,
        description:
          formState.description.trim() || 'Freshly added menu category.',
        imageUrl: formState.imageUrl,
        isActive: formState.isActive,
      };
      setCategories((prev) => [newCategory, ...prev]);
      showToast(`${trimmedName} category added.`);
    }

    setFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deletingCategory) return;
    setCategories((prev) => prev.filter((c) => c.id !== deletingCategory.id));
    showToast(`${deletingCategory.name} deleted.`);
    setDeletingCategory(null);
  };

  return (
    <AdminLayout
      pageTitle="Categories"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search categories..."
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Categories
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Local session only</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Organize Shah Ji menu sections, imagery, and active visibility.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openAddModal}
          >
            Add Category
          </Button>
        </div>

        {/* Search & Status Filter */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <div className="sm:col-span-6 space-y-1.5">
              <label htmlFor="cat-search" className="block text-xs font-bold text-ink">
                Search Categories
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="cat-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by category name..."
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="sm:col-span-4">
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as CategoryStatusFilter)}
                options={[
                  { value: 'all', label: 'All Categories' },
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

        {/* Categories Table */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Grid2X2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Menu Categories
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {filteredCategories.length} categories
            </span>
          </div>

          {filteredCategories.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-base font-bold text-ink">No matching categories</p>
              <p className="text-sm text-muted">
                Adjust your search or create a new category.
              </p>
              <div className="flex items-center justify-center gap-3">
                {hasActiveFilters && (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Clear Filters
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={openAddModal}>
                  Add Category
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Products</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredCategories.map((category) => {
                    const count = productCountBySlug.get(category.slug) ?? 0;
                    return (
                      <tr
                        key={category.id}
                        className="hover:bg-cream/45 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3.5">
                            <img
                              src={category.imageUrl}
                              alt={category.name}
                              width={52}
                              height={52}
                              className="w-12 h-12 rounded-xl object-cover border border-border shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-ink">{category.name}</p>
                              <p className="text-xs text-muted line-clamp-1">
                                {category.description}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-ink tabular-nums whitespace-nowrap">
                          {count} {count === 1 ? 'Product' : 'Products'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(category.id)}
                            aria-label={`Toggle status for ${category.name}`}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-bold border transition-colors cursor-pointer ${
                              category.isActive
                                ? 'bg-emerald-50 text-success border-success/30 hover:bg-emerald-100'
                                : 'bg-cream text-muted border-border hover:text-ink'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{category.isActive ? 'Active' : 'Inactive'}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(category)}
                              aria-label={`Edit ${category.name}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-cream border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingCategory(category)}
                              aria-label={`Delete ${category.name}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill bg-primary-soft text-primary-dark border border-primary/20 text-xs font-bold hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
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

      {/* Add / Edit Category Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCategoryId ? 'Edit Category' : 'Add Category'}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="admin-category-form" variant="primary" size="sm">
              {editingCategoryId ? 'Save Changes' : 'Add Category'}
            </Button>
          </div>
        }
      >
        <form
          id="admin-category-form"
          onSubmit={handleSaveCategory}
          className="space-y-4"
        >
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-input bg-primary-soft border border-primary/25 text-xs font-semibold text-primary-dark"
            >
              {formError}
            </div>
          )}

          <Input
            label="Category Name"
            placeholder="e.g. Loaded Fries"
            value={formState.name}
            onChange={(e) => {
              setFormState((prev) => ({ ...prev, name: e.target.value }));
              setFormError(null);
            }}
          />

          <Textarea
            label="Description"
            placeholder="Short summary for this menu category..."
            rows={2}
            value={formState.description}
            onChange={(e) =>
              setFormState((prev) => ({ ...prev, description: e.target.value }))
            }
          />

          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-ink">Status</span>
            <Toggle
              value={formState.isActive ? 'active' : 'inactive'}
              onChange={(val) =>
                setFormState((prev) => ({ ...prev, isActive: val === 'active' }))
              }
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </div>

          <div className="p-4 rounded-card bg-cream/65 border border-border space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-ink">Category Image</span>
              <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-pill bg-surface border border-border text-xs font-bold text-ink hover:border-primary hover:text-primary transition-colors cursor-pointer">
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

            <div className="flex items-center gap-4">
              <img
                src={formState.imageUrl}
                alt="Category preview"
                className="w-20 h-20 rounded-input object-cover border border-border bg-surface shrink-0"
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

      {/* Delete Category Confirmation Modal */}
      <Modal
        open={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title="Delete Category"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeletingCategory(null)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmDelete}>
              Delete Category
            </Button>
          </div>
        }
      >
        {deletingCategory && (
          <p className="text-sm text-body">
            Remove category{' '}
            <span className="font-bold text-ink">{deletingCategory.name}</span> from
            the demo catalog?
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
