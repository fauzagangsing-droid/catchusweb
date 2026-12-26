import type { ProductStatus } from "@/types/database";

/** Sold-out products stay in the store, so customers can ask for a restock. */
export const PUBLIC_PRODUCT_STATUSES: ProductStatus[] = ["active", "out_of_stock"];
