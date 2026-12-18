import { getSupabaseClient } from '@/services';
import type { AdminAddon, AdminCategory, AdminMenuItem, AdminMenuVariant } from '@/types';

interface DbCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface DbVariantRow {
  id: string;
  menu_item_id: string;
  name: string;
  price: number | string;
  is_available: boolean;
}

interface DbAddonLinkRow {
  addon_id: string;
}

interface DbMenuItemRow {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_vegetarian: boolean;
  is_available: boolean;
  is_active: boolean;
  display_order: number;
  menu_variants: DbVariantRow[] | null;
  menu_item_addons: DbAddonLinkRow[] | null;
}

interface DbAddonRow {
  id: string;
  name: string;
  description: string | null;
  price: number | string;
  is_available: boolean;
}

function mapCategory(row: DbCategoryRow): AdminCategory {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    imageUrl: row.image_url,
    displayOrder: row.display_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapVariant(row: DbVariantRow): AdminMenuVariant {
  return {
    id: row.id,
    menuItemId: row.menu_item_id,
    name: row.name,
    price: Number(row.price),
    isAvailable: row.is_available,
  };
}

export async function fetchAdminCategories(): Promise<AdminCategory[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('categories')
    .select('id, name, slug, description, image_url, display_order, is_active, created_at, updated_at')
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbCategoryRow[]).map(mapCategory);
}

export async function createAdminCategory(input: {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
}): Promise<AdminCategory> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('categories')
    .insert({
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      description: input.description?.trim() || null,
      image_url: input.imageUrl?.trim() || null,
      display_order: input.displayOrder,
      is_active: input.isActive,
    })
    .select('id, name, slug, description, image_url, display_order, is_active, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return mapCategory(data as DbCategoryRow);
}

export async function updateAdminCategory(
  id: string,
  input: {
    name: string;
    slug: string;
    description?: string;
    imageUrl?: string;
    displayOrder: number;
    isActive: boolean;
  },
): Promise<AdminCategory> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('categories')
    .update({
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      description: input.description?.trim() || null,
      image_url: input.imageUrl?.trim() || null,
      display_order: input.displayOrder,
      is_active: input.isActive,
    })
    .eq('id', id)
    .select('id, name, slug, description, image_url, display_order, is_active, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return mapCategory(data as DbCategoryRow);
}

export async function deleteAdminCategory(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchAdminMenuItems(): Promise<AdminMenuItem[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('menu_items')
    .select(
      'id, category_id, name, description, image_url, is_vegetarian, is_available, is_active, display_order, menu_variants ( id, menu_item_id, name, price, is_available ), menu_item_addons ( addon_id )',
    )
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbMenuItemRow[]).map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    isVegetarian: row.is_vegetarian,
    isAvailable: row.is_available,
    isActive: row.is_active,
    displayOrder: row.display_order,
    variants: (row.menu_variants ?? []).map(mapVariant).sort((a, b) => a.price - b.price),
    addonIds: (row.menu_item_addons ?? []).map((link) => link.addon_id),
  }));
}

export async function createAdminMenuItem(input: {
  categoryId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  isActive: boolean;
  displayOrder: number;
}): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('menu_items')
    .insert({
      category_id: input.categoryId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      image_url: input.imageUrl?.trim() || null,
      is_vegetarian: input.isVegetarian,
      is_available: input.isAvailable,
      is_active: input.isActive,
      display_order: input.displayOrder,
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function updateAdminMenuItem(
  id: string,
  input: {
    categoryId: string;
    name: string;
    description?: string;
    imageUrl?: string;
    isVegetarian: boolean;
    isAvailable: boolean;
    isActive: boolean;
    displayOrder: number;
  },
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('menu_items')
    .update({
      category_id: input.categoryId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      image_url: input.imageUrl?.trim() || null,
      is_vegetarian: input.isVegetarian,
      is_available: input.isAvailable,
      is_active: input.isActive,
      display_order: input.displayOrder,
    })
    .eq('id', id);

  if (error) throw new Error(error.message);
}

export async function deleteAdminMenuItem(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('menu_items').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function createAdminVariant(input: {
  menuItemId: string;
  name: string;
  price: number;
  isAvailable: boolean;
}): Promise<AdminMenuVariant> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('menu_variants')
    .insert({
      menu_item_id: input.menuItemId,
      name: input.name.trim(),
      price: input.price,
      is_available: input.isAvailable,
    })
    .select('id, menu_item_id, name, price, is_available')
    .single();

  if (error) throw new Error(error.message);
  return mapVariant(data as DbVariantRow);
}

export async function updateAdminVariant(
  id: string,
  input: { name: string; price: number; isAvailable: boolean },
): Promise<AdminMenuVariant> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('menu_variants')
    .update({
      name: input.name.trim(),
      price: input.price,
      is_available: input.isAvailable,
    })
    .eq('id', id)
    .select('id, menu_item_id, name, price, is_available')
    .single();

  if (error) throw new Error(error.message);
  return mapVariant(data as DbVariantRow);
}

export async function deleteAdminVariant(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('menu_variants').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchAdminAddons(): Promise<AdminAddon[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('addons')
    .select('id, name, description, price, is_available')
    .order('name', { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as DbAddonRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    isAvailable: row.is_available,
  }));
}

export async function createAdminAddon(input: {
  name: string;
  description?: string;
  price: number;
  isAvailable: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('addons').insert({
    name: input.name.trim(),
    description: input.description?.trim() || null,
    price: input.price,
    is_available: input.isAvailable,
  });
  if (error) throw new Error(error.message);
}

export async function updateAdminAddon(
  id: string,
  input: { name: string; description?: string; price: number; isAvailable: boolean },
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('addons')
    .update({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      price: input.price,
      is_available: input.isAvailable,
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteAdminAddon(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('addons').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function syncMenuItemAddons(
  menuItemId: string,
  addonIds: string[],
): Promise<void> {
  const client = getSupabaseClient();
  const { error: deleteError } = await client
    .from('menu_item_addons')
    .delete()
    .eq('menu_item_id', menuItemId);

  if (deleteError) throw new Error(deleteError.message);

  if (addonIds.length === 0) return;

  const { error: insertError } = await client.from('menu_item_addons').insert(
    addonIds.map((addonId) => ({
      menu_item_id: menuItemId,
      addon_id: addonId,
    })),
  );

  if (insertError) throw new Error(insertError.message);
}
