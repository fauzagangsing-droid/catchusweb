import "server-only";
import { cache } from "react";
import { supabase } from "@/lib/supabase";
import type { Banner, Campaign, Category, ProductWithRelations } from "@/types/database";
import {
  getWebsiteSettings as queryWebsiteSettings,
  type WebsiteSettingsResult,
} from "@/lib/website-settings";
import { PUBLIC_PRODUCT_STATUSES } from "@/lib/product-status";

export interface QueryResult<T> {
  data: T | null;
  error: string | null;
}

/** All categories, alphabetical by name. */
export const getCategories = cache(async (): Promise<QueryResult<Category[]>> => {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name", { ascending: true });

  if (error) return { data: null, error: error.message };
  return { data: data ?? [], error: null };
});

/** One category selected by its public slug. */
export const getCategoryBySlug = cache(
  async (slug: string): Promise<QueryResult<Category>> => {
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  }
);

/** All public products, sold-out ones included, with category and image relations, newest first. */
export const getProducts = cache(
  async (): Promise<QueryResult<ProductWithRelations[]>> => {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
          *,
          category:categories ( * ),
          product_images ( * ),
          product_size_inventory ( * )
        `
      )
      .in("status", PUBLIC_PRODUCT_STATUSES)
      .order("created_at", { ascending: false });

    if (error) return { data: null, error: error.message };
    return { data: data ?? [], error: null };
  }
);

/** Two public products selected by an admin for homepage New Arrivals. */
export const getBestSellerProducts = cache(
  async (): Promise<QueryResult<ProductWithRelations[]>> => {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
          *,
          category:categories ( * ),
          product_images ( * ),
          product_size_inventory ( * )
        `
      )
      .in("status", PUBLIC_PRODUCT_STATUSES)
      .eq("featured", true)
      .order("updated_at", { ascending: false })
      .limit(2);

    if (error) return { data: null, error: error.message };
    return { data: data ?? [], error: null };
  }
);

/** Public products belonging to one category. */
export const getProductsByCategory = cache(
  async (categoryId: string): Promise<QueryResult<ProductWithRelations[]>> => {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
          *,
          category:categories ( * ),
          product_images ( * ),
          product_size_inventory ( * )
        `
      )
      .in("status", PUBLIC_PRODUCT_STATUSES)
      .eq("category_id", categoryId)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) return { data: null, error: error.message };
    return { data: data ?? [], error: null };
  }
);

export const getWebsiteSettings = cache(async (): Promise<WebsiteSettingsResult> => {
  return queryWebsiteSettings(supabase);
});

/** Active homepage campaigns in the order configured by an admin. */
export const getActiveBanners = cache(async (): Promise<QueryResult<Banner[]>> => {
  const { data, error } = await supabase
    .from("banners")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) return { data: null, error: error.message };
  return { data: data ?? [], error: null };
});

/** Ordered editorial Campaign blocks shown after New Arrivals. */
export const getActiveCampaigns = cache(async (): Promise<QueryResult<Campaign[]>> => {
  const { data, error } = await supabase
    .from("campaigns")
    .select("*")
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) return { data: null, error: error.message };
  return { data: data ?? [], error: null };
});

/** One public product, sold out or not, for the storefront detail route. */
export const getProductBySlug = cache(
  async (slug: string): Promise<QueryResult<ProductWithRelations>> => {
    const { data, error } = await supabase
      .from("products")
      .select(
        `
          *,
          category:categories ( * ),
          product_images ( * ),
          product_size_inventory ( * )
        `
      )
      .eq("slug", slug)
      .in("status", PUBLIC_PRODUCT_STATUSES)
      .maybeSingle();

    if (error) return { data: null, error: error.message };
    return { data, error: null };
  }
);

/** Public products from the same category for the related-products section. */
export async function getRelatedProducts(
  categoryId: string | null,
  excludeProductId: string,
  limit = 4
): Promise<QueryResult<ProductWithRelations[]>> {
  const { data, error } = await supabase
    .from("products")
    .select(
      `
        *,
        category:categories ( * ),
        product_images ( * ),
        product_size_inventory ( * )
      `
    )
    .in("status", PUBLIC_PRODUCT_STATUSES)
    .neq("id", excludeProductId)
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(Math.max(limit * 3, limit));

  if (error) return { data: null, error: error.message };

  const related = [...(data ?? [])]
    .sort(
      (a, b) =>
        Number(Boolean(categoryId) && b.category_id === categoryId) -
        Number(Boolean(categoryId) && a.category_id === categoryId)
    )
    .slice(0, limit);

  return { data: related, error: null };
}
