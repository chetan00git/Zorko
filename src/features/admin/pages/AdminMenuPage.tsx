import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminConfirmDialog } from '@/features/admin/components/AdminConfirmDialog';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
} from '@/features/admin/components/AdminFeedback';
import { AdminStatusBadge } from '@/features/admin/components/AdminStatusBadge';
import {
  createAdminAddon,
  createAdminCategory,
  createAdminMenuItem,
  createAdminVariant,
  deleteAdminAddon,
  deleteAdminCategory,
  deleteAdminMenuItem,
  deleteAdminVariant,
  fetchAdminAddons,
  fetchAdminCategories,
  fetchAdminMenuItems,
  syncMenuItemAddons,
  updateAdminAddon,
  updateAdminCategory,
  updateAdminMenuItem,
  updateAdminVariant,
} from '@/features/admin/services/adminMenuService';
import { listMenuImages, uploadMenuImage } from '@/features/admin/services/adminStorageService';
import { useDocumentTitle } from '@/hooks';
import { resolveFallbackImage } from '@/services';
import type {
  AdminAddon,
  AdminCategory,
  AdminMenuItem,
  AdminMenuVariant,
  AdminStorageImage,
} from '@/types';
import { cn, formatCurrency, isSafeHttpUrl, sanitizePlainText } from '@/utils';

type MenuTab = 'dishes' | 'categories' | 'addons';

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Unified Menu Management module covering Categories, Dishes, Variants, and Addons.
 */
export function AdminMenuPage() {
  useDocumentTitle('Menu, Variants & Addons');

  const [activeTab, setActiveTab] = useState<MenuTab>('dishes');
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [items, setItems] = useState<AdminMenuItem[]>([]);
  const [addons, setAddons] = useState<AdminAddon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Category form state
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(0);
  const [catActive, setCatActive] = useState(true);
  const [savingCategory, setSavingCategory] = useState(false);

  // Dish form state
  const [editingDish, setEditingDish] = useState<AdminMenuItem | null>(null);
  const [dishCategoryId, setDishCategoryId] = useState('');
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishImageUrl, setDishImageUrl] = useState('');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishAvailable, setDishAvailable] = useState(true);
  const [dishActive, setDishActive] = useState(true);
  const [dishOrder, setDishOrder] = useState(0);
  const [dishAddonIds, setDishAddonIds] = useState<string[]>([]);
  const [initialVariantName, setInitialVariantName] = useState('Regular');
  const [initialVariantPrice, setInitialVariantPrice] = useState('');
  const [dishFormError, setDishFormError] = useState<string | null>(null);
  const [uploadingDishImg, setUploadingDishImg] = useState(false);
  const [savingDish, setSavingDish] = useState(false);
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [galleryImages, setGalleryImages] = useState<AdminStorageImage[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  // Variant inline form state (for selected dish)
  const [selectedDishForVariants, setSelectedDishForVariants] = useState<string | null>(null);
  const [editingVariant, setEditingVariant] = useState<AdminMenuVariant | null>(null);
  const [varName, setVarName] = useState('');
  const [varPrice, setVarPrice] = useState('');
  const [varAvailable, setVarAvailable] = useState(true);
  const [savingVariant, setSavingVariant] = useState(false);

  // Addon form state
  const [editingAddon, setEditingAddon] = useState<AdminAddon | null>(null);
  const [addonName, setAddonName] = useState('');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonPrice, setAddonPrice] = useState('');
  const [addonAvailable, setAddonAvailable] = useState(true);
  const [savingAddon, setSavingAddon] = useState(false);

  // Confirm delete dialog
  const [deleteDialog, setDeleteDialog] = useState<{
    kind: 'category' | 'dish' | 'variant' | 'addon';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCatalog = useCallback(async () => {
    try {
      const [cats, menuList, addonList] = await Promise.all([
        fetchAdminCategories(),
        fetchAdminMenuItems(),
        fetchAdminAddons(),
      ]);
      setCategories(cats);
      setItems(menuList);
      setAddons(addonList);
      setDishCategoryId((prev) => prev || cats[0]?.id || '');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAll = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAdminCategories(), fetchAdminMenuItems(), fetchAdminAddons()])
      .then(([cats, menuList, addonList]) => {
        if (cancelled) return;
        setCategories(cats);
        setItems(menuList);
        setAddons(addonList);
        setDishCategoryId((prev) => prev || cats[0]?.id || '');
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load menu catalog.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, categoryFilter]);

  const variantTargetDish = useMemo(
    () => items.find((i) => i.id === selectedDishForVariants) ?? null,
    [items, selectedDishForVariants],
  );

  const resetCategoryForm = () => {
    setEditingCategory(null);
    setCatName('');
    setCatSlug('');
    setCatDesc('');
    setCatOrder(categories.length);
    setCatActive(true);
  };

  const resetDishForm = () => {
    setEditingDish(null);
    setDishCategoryId(categories[0]?.id ?? '');
    setDishName('');
    setDishDesc('');
    setDishImageUrl('');
    setDishVeg(true);
    setDishAvailable(true);
    setDishActive(true);
    setDishOrder(items.length);
    setDishAddonIds([]);
    setInitialVariantName('Regular');
    setInitialVariantPrice('');
    setDishFormError(null);
    setShowGalleryPicker(false);
  };

  const resetVariantForm = () => {
    setEditingVariant(null);
    setVarName('');
    setVarPrice('');
    setVarAvailable(true);
  };

  const resetAddonForm = () => {
    setEditingAddon(null);
    setAddonName('');
    setAddonDesc('');
    setAddonPrice('');
    setAddonAvailable(true);
  };

  const handleSaveCategory = async (event: FormEvent) => {
    event.preventDefault();
    if (!catName.trim()) {
      setError('Category name is required.');
      return;
    }
    const resolvedSlug = catSlug.trim() ? slugify(catSlug) : slugify(catName);
    if (!resolvedSlug) {
      setError('Category slug must contain lowercase letters or numbers.');
      return;
    }

    setSavingCategory(true);
    setError(null);
    try {
      const payload = {
        name: catName,
        slug: resolvedSlug,
        description: catDesc,
        displayOrder: Number.isFinite(catOrder) ? Math.max(0, catOrder) : 0,
        isActive: catActive,
      };
      if (editingCategory) {
        await updateAdminCategory(editingCategory.id, payload);
      } else {
        await createAdminCategory(payload);
      }
      resetCategoryForm();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDishImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingDishImg(true);
    setError(null);
    try {
      const uploaded = await uploadMenuImage(file, 'dishes');
      setDishImageUrl(uploaded.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload dish image.');
    } finally {
      setUploadingDishImg(false);
    }
  };

  const handleToggleGalleryPicker = async () => {
    if (showGalleryPicker) {
      setShowGalleryPicker(false);
      return;
    }
    setShowGalleryPicker(true);
    setGalleryLoading(true);
    setGalleryError(null);
    try {
      const imgs = await listMenuImages('dishes');
      setGalleryImages(imgs);
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : 'Failed to load gallery images.');
    } finally {
      setGalleryLoading(false);
    }
  };

  const handleSaveDish = async (event: FormEvent) => {
    event.preventDefault();
    setDishFormError(null);

    if (!dishCategoryId) {
      const msg = 'Create or select a category before saving a dish.';
      setDishFormError(msg);
      setError(msg);
      return;
    }
    if (!dishName.trim()) {
      const msg = 'Dish name is required.';
      setDishFormError(msg);
      setError(msg);
      return;
    }

    const cleanImageUrl = dishImageUrl.trim();
    if (cleanImageUrl && !isSafeHttpUrl(cleanImageUrl)) {
      const msg = 'Image URL must start with https:// (no javascript: or unsafe links).';
      setDishFormError(msg);
      setError(msg);
      return;
    }

    let parsedInitialPrice = 0;
    if (!editingDish) {
      if (!initialVariantName.trim()) {
        const msg = 'Initial variant name is required (for example: Regular or Half).';
        setDishFormError(msg);
        setError(msg);
        return;
      }
      parsedInitialPrice = Number(initialVariantPrice);
      if (!initialVariantPrice.trim() || !Number.isFinite(parsedInitialPrice) || parsedInitialPrice <= 0) {
        const msg = 'Enter a valid positive price (₹) for the initial variant.';
        setDishFormError(msg);
        setError(msg);
        return;
      }
    }

    setSavingDish(true);
    setError(null);
    try {
      const payload = {
        categoryId: dishCategoryId,
        name: sanitizePlainText(dishName, 120),
        description: sanitizePlainText(dishDesc, 600),
        imageUrl: cleanImageUrl,
        isVegetarian: dishVeg,
        isAvailable: dishAvailable,
        isActive: dishActive,
        displayOrder: Number.isFinite(dishOrder) ? Math.max(0, dishOrder) : 0,
      };
      let savedId = editingDish?.id ?? '';
      if (editingDish) {
        await updateAdminMenuItem(editingDish.id, payload);
      } else {
        savedId = await createAdminMenuItem(payload);
        await createAdminVariant({
          menuItemId: savedId,
          name: initialVariantName.trim(),
          price: parsedInitialPrice,
          isAvailable: true,
        });
      }
      await syncMenuItemAddons(savedId, dishAddonIds);
      resetDishForm();
      await loadAll();
      setSelectedDishForVariants(savedId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save dish.';
      setDishFormError(msg);
      setError(msg);
    } finally {
      setSavingDish(false);
    }
  };

  const handleSaveVariant = async (event: FormEvent) => {
    event.preventDefault();
    if (!variantTargetDish) return;
    const numericPrice = Number(varPrice);
    if (!varName.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('Variant name and a non-negative numeric price are required.');
      return;
    }

    setSavingVariant(true);
    setError(null);
    try {
      if (editingVariant) {
        await updateAdminVariant(editingVariant.id, {
          name: varName,
          price: Math.round(numericPrice * 100) / 100,
          isAvailable: varAvailable,
        });
      } else {
        await createAdminVariant({
          menuItemId: variantTargetDish.id,
          name: varName,
          price: Math.round(numericPrice * 100) / 100,
          isAvailable: varAvailable,
        });
      }
      resetVariantForm();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save variant.');
    } finally {
      setSavingVariant(false);
    }
  };

  const handleSaveAddon = async (event: FormEvent) => {
    event.preventDefault();
    const numericPrice = Number(addonPrice);
    if (!addonName.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setError('Addon name and a non-negative numeric price are required.');
      return;
    }

    setSavingAddon(true);
    setError(null);
    try {
      const payload = {
        name: addonName,
        description: addonDesc,
        price: Math.round(numericPrice * 100) / 100,
        isAvailable: addonAvailable,
      };
      if (editingAddon) {
        await updateAdminAddon(editingAddon.id, payload);
      } else {
        await createAdminAddon(payload);
      }
      resetAddonForm();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save addon.');
    } finally {
      setSavingAddon(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog) return;
    setDeleting(true);
    setError(null);
    try {
      if (deleteDialog.kind === 'category') {
        await deleteAdminCategory(deleteDialog.id);
      } else if (deleteDialog.kind === 'dish') {
        await deleteAdminMenuItem(deleteDialog.id);
        if (selectedDishForVariants === deleteDialog.id) {
          setSelectedDishForVariants(null);
        }
      } else if (deleteDialog.kind === 'variant') {
        await deleteAdminVariant(deleteDialog.id);
      } else {
        await deleteAdminAddon(deleteDialog.id);
      }
      setDeleteDialog(null);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Delete failed (categories with existing dishes cannot be deleted).',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-dark sm:text-4xl">
            Menu, Variants &amp; Addons
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage categories, vegetarian dishes, portion prices, and optional addons.
          </p>
        </div>

        {/* Sub-module Tabs */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Menu management sections">
          {(
            [
              { id: 'dishes', label: `Dishes & Variants (${items.length})`, icon: UtensilsCrossed },
              { id: 'categories', label: `Categories (${categories.length})`, icon: Layers },
              { id: 'addons', label: `Addons (${addons.length})`, icon: Tag },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm',
                activeTab === id
                  ? 'bg-brand-dark text-brand-gold shadow-xs'
                  : 'border border-[var(--color-border-strong)] bg-white text-brand-dark hover:border-brand-gold',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={() => void loadAll()} />}

      {loading ? (
        <AdminLoadingState label="Loading menu management..." />
      ) : (
        <>
          {/* TAB 1: DISHES & VARIANTS */}
          {activeTab === 'dishes' && (
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              {/* Dish Editor Form */}
              <form
                onSubmit={handleSaveDish}
                className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-brand-dark">
                    {editingDish ? `Edit: ${editingDish.name}` : 'Add New Dish'}
                  </h2>
                  {editingDish && (
                    <button
                      type="button"
                      onClick={resetDishForm}
                      className="cursor-pointer text-xs font-semibold text-brand-orange hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="dish-cat" className="block text-xs font-semibold text-brand-dark">
                    Category *
                  </label>
                  <select
                    id="dish-cat"
                    required
                    value={dishCategoryId}
                    onChange={(e) => setDishCategoryId(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
                  >
                    <option value="">Select category...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dish-name" className="block text-xs font-semibold text-brand-dark">
                    Dish Name *
                  </label>
                  <input
                    id="dish-name"
                    type="text"
                    required
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="e.g. Paneer Tikka Pizza"
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
                  />
                </div>

                <div>
                  <label htmlFor="dish-desc" className="block text-xs font-semibold text-brand-dark">
                    Description
                  </label>
                  <textarea
                    id="dish-desc"
                    rows={2}
                    value={dishDesc}
                    onChange={(e) => setDishDesc(e.target.value)}
                    placeholder="Short dish description..."
                    className="mt-1 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
                  />
                </div>

                <div>
                  <label htmlFor="dish-img" className="block text-xs font-semibold text-brand-dark">
                    Image URL (upload or pick from Storage)
                  </label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <input
                      id="dish-img"
                      type="url"
                      value={dishImageUrl}
                      onChange={(e) => setDishImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="min-h-10 min-w-0 flex-1 rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-xs text-brand-dark"
                    />
                    <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-surface-light px-3 text-xs font-semibold text-brand-dark hover:border-brand-gold">
                      <Upload className="size-3.5" aria-hidden="true" />
                      <span>{uploadingDishImg ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        disabled={uploadingDishImg}
                        onChange={(e) => void handleDishImageUpload(e)}
                        className="visually-hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleToggleGalleryPicker()}
                      className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-xs font-semibold text-brand-dark hover:border-brand-gold"
                    >
                      <ImageIcon className="size-3.5" aria-hidden="true" />
                      <span>{showGalleryPicker ? 'Close Gallery' : 'Pick Saved'}</span>
                    </button>
                  </div>

                  {showGalleryPicker && (
                    <div className="mt-2 rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/60 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-brand-dark">
                          Storage Dish Gallery
                        </p>
                        <button
                          type="button"
                          aria-label="Close image gallery picker"
                          onClick={() => setShowGalleryPicker(false)}
                          className="cursor-pointer rounded-full p-1 text-ink-muted hover:text-brand-dark"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {galleryLoading ? (
                        <p className="mt-2 text-xs text-ink-muted">Loading uploaded images...</p>
                      ) : galleryError ? (
                        <p className="mt-2 text-xs text-red-700">{galleryError}</p>
                      ) : galleryImages.length === 0 ? (
                        <p className="mt-2 text-xs text-ink-muted">
                          No uploaded dish images found in Storage yet.
                        </p>
                      ) : (
                        <div className="mt-2 grid max-h-48 grid-cols-3 gap-2 overflow-y-auto pr-1">
                          {galleryImages.map((img) => {
                            const selected = dishImageUrl === img.publicUrl;
                            return (
                              <button
                                key={img.path}
                                type="button"
                                onClick={() => {
                                  setDishImageUrl(img.publicUrl);
                                  setShowGalleryPicker(false);
                                }}
                                className={cn(
                                  'group relative overflow-hidden rounded-lg border bg-white text-left transition-all',
                                  selected
                                    ? 'border-brand-orange ring-2 ring-brand-orange/40'
                                    : 'border-[var(--color-border-subtle)] hover:border-brand-gold',
                                )}
                                title={img.name}
                              >
                                <img
                                  src={img.publicUrl}
                                  alt={img.name}
                                  className="h-16 w-full object-cover"
                                  loading="lazy"
                                />
                                <span className="block truncate px-1.5 py-1 text-[10px] font-medium text-ink-muted">
                                  {img.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {!editingDish && (
                  <fieldset className="rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/40 p-3">
                    <legend className="px-1 text-xs font-semibold text-brand-dark">
                      Initial Price Variant *
                    </legend>
                    <div className="mt-1 grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="dish-initial-var-name"
                          className="block text-[11px] font-semibold text-ink-muted"
                        >
                          Size / Variant *
                        </label>
                        <input
                          id="dish-initial-var-name"
                          type="text"
                          required
                          value={initialVariantName}
                          onChange={(e) => {
                            setInitialVariantName(e.target.value);
                            setDishFormError(null);
                          }}
                          placeholder="e.g. Regular"
                          className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 py-2 text-sm text-brand-dark"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="dish-initial-var-price"
                          className="block text-[11px] font-semibold text-ink-muted"
                        >
                          Price (₹) *
                        </label>
                        <input
                          id="dish-initial-var-price"
                          type="number"
                          step="0.01"
                          min="1"
                          required
                          value={initialVariantPrice}
                          onChange={(e) => {
                            setInitialVariantPrice(e.target.value);
                            setDishFormError(null);
                          }}
                          placeholder="e.g. 199"
                          className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 py-2 text-sm text-brand-dark"
                        />
                      </div>
                    </div>
                  </fieldset>
                )}

                {dishFormError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
                  >
                    {dishFormError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="dish-order"
                      className="block text-xs font-semibold text-brand-dark"
                    >
                      Display Order
                    </label>
                    <input
                      id="dish-order"
                      type="number"
                      min={0}
                      value={dishOrder}
                      onChange={(e) => setDishOrder(Number(e.target.value))}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
                    />
                  </div>

                  <div className="flex flex-col justify-end gap-1.5 text-xs font-semibold text-brand-dark">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={dishVeg}
                        onChange={(e) => setDishVeg(e.target.checked)}
                        className="accent-emerald-600"
                      />
                      <span>Vegetarian</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={dishAvailable}
                        onChange={(e) => setDishAvailable(e.target.checked)}
                        className="accent-[var(--hof-orange)]"
                      />
                      <span>In Stock (Available)</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={dishActive}
                        onChange={(e) => setDishActive(e.target.checked)}
                        className="accent-[var(--hof-orange)]"
                      />
                      <span>Active on Menu</span>
                    </label>
                  </div>
                </div>

                {addons.length > 0 && (
                  <fieldset className="rounded-xl border border-[var(--color-border-subtle)] bg-surface-light/40 p-3">
                    <legend className="px-1 text-xs font-semibold text-brand-dark">
                      Permitted Addons
                    </legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {addons.map((addon) => {
                        const checked = dishAddonIds.includes(addon.id);
                        return (
                          <label
                            key={addon.id}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
                              checked
                                ? 'border-brand-orange bg-brand-gold-soft text-brand-dark'
                                : 'border-[var(--color-border-strong)] bg-white text-ink-muted',
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setDishAddonIds((prev) =>
                                  prev.includes(addon.id)
                                    ? prev.filter((id) => id !== addon.id)
                                    : [...prev, addon.id],
                                )
                              }
                              className="visually-hidden"
                            />
                            {checked && <Check className="size-3 text-brand-orange" aria-hidden="true" />}
                            <span>
                              {addon.name} ({formatCurrency(addon.price)})
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}

                <Button type="submit" variant="primary" size="md" fullWidth isLoading={savingDish}>
                  {editingDish ? 'Save Dish Changes' : 'Create Dish'}
                </Button>
              </form>

              {/* Dishes List + Variant Manager */}
              <div className="space-y-5 lg:col-span-7">
                {/* Search + Filter Bar */}
                <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 sm:flex-row">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Search dishes"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter dishes by name..."
                      className="min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 py-2 pr-3 pl-9 text-sm text-brand-dark"
                    />
                  </div>
                  <select
                    aria-label="Filter dishes by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="min-h-10 rounded-xl border border-[var(--color-border-strong)] bg-surface-light/40 px-3 py-2 text-sm text-brand-dark"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredDishes.length === 0 ? (
                  <AdminEmptyState
                    icon={<UtensilsCrossed className="size-6" />}
                    title="No dishes found"
                    description="Create your first category and dish using the form, or clear your filter."
                  />
                ) : (
                  <div className="space-y-3">
                    {filteredDishes.map((dish) => (
                      <article
                        key={dish.id}
                        className="rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            {dish.imageUrl ? (
                              <img
                                src={dish.imageUrl}
                                alt={dish.name}
                                className="size-14 shrink-0 rounded-xl object-cover"
                              />
                            ) : (
                              <div
                                title="Using default category photo — click Edit to upload a custom image"
                                className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-white"
                              >
                                <img
                                  src={
                                    resolveFallbackImage(
                                      dish.name,
                                      categoryNameMap.get(dish.categoryId) ?? '',
                                    ).image
                                  }
                                  alt={dish.name}
                                  className="size-full object-contain p-1"
                                />
                              </div>
                            )}

                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-brand-dark sm:text-base">
                                  {dish.name}
                                </h3>
                                <AdminStatusBadge
                                  value={dish.isAvailable ? 'available' : 'unavailable'}
                                />
                                {!dish.isActive && <AdminStatusBadge value="inactive" />}
                                {!dish.variants.some((v) => v.isAvailable) && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                    <AlertTriangle className="size-3" aria-hidden="true" />
                                    <span>No available variant</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-brand-orange">
                                {categoryNameMap.get(dish.categoryId) ?? 'Uncategorized'}
                              </p>
                              {dish.description && (
                                <p className="mt-1 text-xs text-ink-muted">{dish.description}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedDishForVariants(
                                  selectedDishForVariants === dish.id ? null : dish.id,
                                );
                                resetVariantForm();
                              }}
                            >
                              Variants ({dish.variants.length})
                            </Button>
                            <button
                              type="button"
                              aria-label={`Edit ${dish.name}`}
                              onClick={() => {
                                setEditingDish(dish);
                                setDishCategoryId(dish.categoryId);
                                setDishName(dish.name);
                                setDishDesc(dish.description ?? '');
                                setDishImageUrl(dish.imageUrl ?? '');
                                setDishVeg(dish.isVegetarian);
                                setDishAvailable(dish.isAvailable);
                                setDishActive(dish.isActive);
                                setDishOrder(dish.displayOrder);
                                setDishAddonIds(dish.addonIds);
                              }}
                              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-[var(--color-border-strong)] text-brand-dark hover:border-brand-gold"
                            >
                              <Edit3 className="size-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${dish.name}`}
                              onClick={() =>
                                setDeleteDialog({ kind: 'dish', id: dish.id, label: dish.name })
                              }
                              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Variant Manager */}
                        {selectedDishForVariants === dish.id && (
                          <div className="mt-4 border-t border-[var(--color-border-subtle)] pt-4">
                            <h4 className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                              Sizes &amp; Prices for {dish.name}
                            </h4>

                            {dish.variants.length === 0 ? (
                              <p className="mt-2 text-xs text-amber-700">
                                Add at least one variant/price so customers can order this dish.
                              </p>
                            ) : (
                              <ul className="mt-2 divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)]">
                                {dish.variants.map((variant) => (
                                  <li
                                    key={variant.id}
                                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-brand-dark">
                                        {variant.name}
                                      </span>
                                      <span className="font-semibold text-brand-orange">
                                        {formatCurrency(variant.price)}
                                      </span>
                                      <AdminStatusBadge
                                        value={variant.isAvailable ? 'available' : 'unavailable'}
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingVariant(variant);
                                          setVarName(variant.name);
                                          setVarPrice(String(variant.price));
                                          setVarAvailable(variant.isAvailable);
                                        }}
                                        className="cursor-pointer font-semibold text-brand-dark hover:text-brand-orange"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteDialog({
                                            kind: 'variant',
                                            id: variant.id,
                                            label: `${dish.name} — ${variant.name}`,
                                          })
                                        }
                                        className="cursor-pointer font-semibold text-red-600 hover:underline"
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}

                            <form
                              onSubmit={handleSaveVariant}
                              className="mt-3 flex flex-wrap items-center gap-2"
                            >
                              <input
                                type="text"
                                required
                                placeholder="Variant (e.g. Regular)"
                                value={varName}
                                onChange={(e) => setVarName(e.target.value)}
                                className="min-h-9 flex-1 rounded-xl border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-brand-dark"
                              />
                              <input
                                type="number"
                                required
                                step="0.01"
                                min={0}
                                placeholder="Price (₹)"
                                value={varPrice}
                                onChange={(e) => setVarPrice(e.target.value)}
                                className="min-h-9 w-28 rounded-xl border border-[var(--color-border-strong)] px-3 py-1.5 text-xs text-brand-dark"
                              />
                              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-dark">
                                <input
                                  type="checkbox"
                                  checked={varAvailable}
                                  onChange={(e) => setVarAvailable(e.target.checked)}
                                  className="accent-[var(--hof-orange)]"
                                />
                                <span>Available</span>
                              </label>
                              <Button
                                type="submit"
                                variant="dark"
                                size="sm"
                                isLoading={savingVariant}
                                leftIcon={<Plus className="size-3.5" />}
                              >
                                {editingVariant ? 'Update' : 'Add Variant'}
                              </Button>
                              {editingVariant && (
                                <button
                                  type="button"
                                  onClick={resetVariantForm}
                                  className="cursor-pointer text-xs text-ink-muted underline"
                                >
                                  Cancel
                                </button>
                              )}
                            </form>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <form
                onSubmit={handleSaveCategory}
                className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-brand-dark">
                    {editingCategory ? `Edit: ${editingCategory.name}` : 'Add Category'}
                  </h2>
                  {editingCategory && (
                    <button
                      type="button"
                      onClick={resetCategoryForm}
                      className="cursor-pointer text-xs font-semibold text-brand-orange hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="cat-name" className="block text-xs font-semibold text-brand-dark">
                    Category Name *
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => {
                      setCatName(e.target.value);
                      if (!editingCategory) setCatSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. Pizza"
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                  />
                </div>

                <div>
                  <label htmlFor="cat-slug" className="block text-xs font-semibold text-brand-dark">
                    Slug *
                  </label>
                  <input
                    id="cat-slug"
                    type="text"
                    required
                    value={catSlug}
                    onChange={(e) => setCatSlug(e.target.value)}
                    placeholder="e.g. pizza"
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 font-mono text-xs text-brand-dark"
                  />
                </div>

                <div>
                  <label htmlFor="cat-desc" className="block text-xs font-semibold text-brand-dark">
                    Description
                  </label>
                  <input
                    id="cat-desc"
                    type="text"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="w-28">
                    <label
                      htmlFor="cat-order"
                      className="block text-xs font-semibold text-brand-dark"
                    >
                      Sort Order
                    </label>
                    <input
                      id="cat-order"
                      type="number"
                      min={0}
                      value={catOrder}
                      onChange={(e) => setCatOrder(Number(e.target.value))}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                    />
                  </div>
                  <label className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-brand-dark">
                    <input
                      type="checkbox"
                      checked={catActive}
                      onChange={(e) => setCatActive(e.target.checked)}
                      className="accent-[var(--hof-orange)]"
                    />
                    <span>Active</span>
                  </label>
                </div>

                <Button type="submit" variant="primary" size="md" fullWidth isLoading={savingCategory}>
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </Button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                {categories.length === 0 ? (
                  <AdminEmptyState
                    icon={<Layers className="size-6" />}
                    title="No categories yet"
                    description="Add menu categories like Pizza, Burgers, Momos, Pasta, Chinese, or Beverages."
                  />
                ) : (
                  categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-brand-dark">{cat.name}</h3>
                          <AdminStatusBadge value={cat.isActive ? 'active' : 'inactive'} />
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-ink-muted">
                          /{cat.slug} &middot; Order: {cat.displayOrder}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingCategory(cat);
                            setCatName(cat.name);
                            setCatSlug(cat.slug);
                            setCatDesc(cat.description ?? '');
                            setCatOrder(cat.displayOrder);
                            setCatActive(cat.isActive);
                          }}
                        >
                          Edit
                        </Button>
                        <button
                          type="button"
                          aria-label={`Delete ${cat.name}`}
                          onClick={() =>
                            setDeleteDialog({ kind: 'category', id: cat.id, label: cat.name })
                          }
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ADDONS */}
          {activeTab === 'addons' && (
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <form
                onSubmit={handleSaveAddon}
                className="space-y-4 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-5 shadow-2xs lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-brand-dark">
                    {editingAddon ? `Edit: ${editingAddon.name}` : 'Add New Addon'}
                  </h2>
                  {editingAddon && (
                    <button
                      type="button"
                      onClick={resetAddonForm}
                      className="cursor-pointer text-xs font-semibold text-brand-orange hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="addon-name" className="block text-xs font-semibold text-brand-dark">
                    Addon Name *
                  </label>
                  <input
                    id="addon-name"
                    type="text"
                    required
                    value={addonName}
                    onChange={(e) => setAddonName(e.target.value)}
                    placeholder="e.g. Extra Cheese"
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                  />
                </div>

                <div>
                  <label htmlFor="addon-desc" className="block text-xs font-semibold text-brand-dark">
                    Description
                  </label>
                  <input
                    id="addon-desc"
                    type="text"
                    value={addonDesc}
                    onChange={(e) => setAddonDesc(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <label
                      htmlFor="addon-price"
                      className="block text-xs font-semibold text-brand-dark"
                    >
                      Price (₹) *
                    </label>
                    <input
                      id="addon-price"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                      value={addonPrice}
                      onChange={(e) => setAddonPrice(e.target.value)}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--color-border-strong)] px-3 py-2 text-sm text-brand-dark"
                    />
                  </div>
                  <label className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-brand-dark">
                    <input
                      type="checkbox"
                      checked={addonAvailable}
                      onChange={(e) => setAddonAvailable(e.target.checked)}
                      className="accent-[var(--hof-orange)]"
                    />
                    <span>Available</span>
                  </label>
                </div>

                <Button type="submit" variant="primary" size="md" fullWidth isLoading={savingAddon}>
                  {editingAddon ? 'Update Addon' : 'Create Addon'}
                </Button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                {addons.length === 0 ? (
                  <AdminEmptyState
                    icon={<Tag className="size-6" />}
                    title="No addons configured"
                    description="Create optional extras like dips or cheese toppings and link them to dishes."
                  />
                ) : (
                  addons.map((addon) => (
                    <div
                      key={addon.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--color-border-subtle)] bg-white p-4 shadow-2xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-brand-dark">{addon.name}</h3>
                          <AdminStatusBadge
                            value={addon.isAvailable ? 'available' : 'unavailable'}
                          />
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-brand-orange">
                          {formatCurrency(addon.price)}
                          {addon.description ? ` · ${addon.description}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingAddon(addon);
                            setAddonName(addon.name);
                            setAddonDesc(addon.description ?? '');
                            setAddonPrice(String(addon.price));
                            setAddonAvailable(addon.isAvailable);
                          }}
                        >
                          Edit
                        </Button>
                        <button
                          type="button"
                          aria-label={`Delete ${addon.name}`}
                          onClick={() =>
                            setDeleteDialog({ kind: 'addon', id: addon.id, label: addon.name })
                          }
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-600 hover:text-white"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteDialog)}
        title={`Delete ${deleteDialog?.kind ?? 'Item'}`}
        description={`Are you sure you want to permanently delete "${deleteDialog?.label ?? ''}"?`}
        confirmLabel="Delete"
        isLoading={deleting}
        onCancel={() => setDeleteDialog(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
