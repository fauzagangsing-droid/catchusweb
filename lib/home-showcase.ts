import { formatRupiah, resolveProductImage } from "@/lib/adapters";
import { safeNavigationHref } from "@/lib/safe-url";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";
import type { ProductSize, ProductWithRelations } from "@/types/database";

/**
 * Presentation settings for the homepage. Only wording, order and picture
 * framing live here. Price, stock, sizes and photos always come from the
 * product data.
 */
interface ProductDisplay {
  /** Short name for posters. Falls back to a cleaned-up product name. */
  label: string;
  /** Extra line on the poster, shown when there are no sizes to list. */
  info?: string;
  /** Width divided by height of the poster picture. */
  ratio?: number;
  /** Enlarges photos that have a wide empty margin around the product. */
  zoom?: number;
}

const RULER = "catchus-club-f-ck-the-ruler";
const HOODIE = "hoodie-catchus";
const BEANIE = "beanie-hat-catchus-inverted-cross-knit-cotton-rajut";
const CUC_CHROME = "catchus-cuc-chrome";
const GREAT_PROGRESS = "Catchus-club-the-great-progress-tshirt";

const PRODUCT_DISPLAY: Record<string, ProductDisplay> = {
  [RULER]: { label: "Ruler tee", ratio: 804 / 628 },
  [HOODIE]: { label: "Hoodie", info: "330 GSM, oversize", ratio: 763 / 774 },
  [BEANIE]: { label: "Beanie", ratio: 713 / 624, zoom: 1.5 },
  [CUC_CHROME]: { label: "C.U.C CHROME" },
  [GREAT_PROGRESS]: { label: "The Great Progress", zoom: 1.12 },
};

/** The model in the hero poster wears this product. */
const HERO_SLUG = RULER;
/** Shown first on the rack while in stock. Other products follow, newest first. */
const RACK_ORDER = [RULER, HOODIE, BEANIE];
const RACK_LIMIT = 3;
/** Named first in the sold-out section while they are out of stock. */
const SOLD_OUT_ORDER = [CUC_CHROME, GREAT_PROGRESS];
const LOW_STOCK_LIMIT = 5;
const SIZE_ORDER: ProductSize[] = ["S", "M", "L", "XL"];
const MIN_PHONE_DIGITS = 9;

/** Numbered dots on the lookbook photo, positioned on the people in it. */
const LOOKBOOK_SPOTS = [
  {
    slug: RULER,
    name: "F*ck the ruler",
    note: "Kaos boxy, cotton 16s.",
    dot: { left: "61%", top: "58%" },
    circle: { left: "19%", top: "46%", width: "39%" },
  },
  {
    slug: CUC_CHROME,
    name: "C.U.C Chrome",
    note: "Kaos boxy, cotton 16s.",
    dot: { left: "6%", top: "63%" },
    circle: { left: "1%", top: "37%", width: "26%" },
  },
  {
    slug: BEANIE,
    name: "Beanie",
    note: "Inverted Cross, rajut.",
    dot: { left: "7%", top: "21%" },
    circle: { left: "5.5%", top: "20%", width: "20%" },
  },
];

export interface SizeOption {
  size: ProductSize;
  available: boolean;
}

export interface ShowcaseProduct {
  id: string;
  href: string;
  name: string;
  label: string;
  image: string;
  imageRatio: number;
  imageZoom: number;
  price: string;
  priceTag: string;
  info: string;
  sizes: SizeOption[];
  inStock: boolean;
}

export interface LookbookSpot {
  number: number;
  name: string;
  note: string;
  dot: { left: string; top: string };
  circle: { left: string; top: string; width: string };
  product: ShowcaseProduct;
  restockHref: string | null;
}

export interface SoldOutShowcase {
  names: string[];
  /** The cut-out photo shows this product, so it only fits while sold out. */
  showModel: boolean;
  crossedOut: ShowcaseProduct;
  restockHref: string | null;
}

export interface HomeShowcase {
  hero: ShowcaseProduct | null;
  rack: ShowcaseProduct[];
  productCount: number;
  lookbook: LookbookSpot[];
  soldOut: SoldOutShowcase | null;
}

/** "Rp135.000", without the space used by the older pages. */
export function formatPosterPrice(amount: number): string {
  return formatRupiah(amount).replace("Rp ", "Rp");
}

/** 135000 becomes "135K". Prices that are not whole thousands keep all digits. */
function formatPriceTag(amount: number): string {
  return amount % 1000 === 0
    ? `${amount / 1000}K`
    : Math.round(amount).toLocaleString("id-ID");
}

/** Drops the brand and the "Tshirt" suffix that every product name repeats. */
export function shortProductName(name: string): string {
  const cleaned = name
    .replace(/catchus(\s+club)?/gi, " ")
    .replace(/\b(boxy\s+)?t-?shirt\b/gi, " ")
    .replace(/~/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s-]+|[\s-]+$/g, "");
  return cleaned || name;
}

export function productLabel(product: { slug: string; name: string }): string {
  return PRODUCT_DISPLAY[product.slug]?.label ?? shortProductName(product.name);
}

export function whatsappHref(
  contact: string | null,
  message?: string
): string | null {
  if (!contact) return null;
  const phone = normalizeWhatsAppPhone(contact);
  // Short links such as wa.me/message/CODE carry no phone number to rebuild.
  if (!phone || phone.length < MIN_PHONE_DIGITS) return safeNavigationHref(contact);
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${phone}${query}`;
}

function toShowcaseProduct(product: ProductWithRelations): ShowcaseProduct {
  const display = PRODUCT_DISPLAY[product.slug];
  const sizes = product.product_size_inventory
    .filter((size) => size.is_enabled)
    .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size))
    .map((size) => ({ size: size.size, available: size.stock > 0 }));
  const inStock =
    sizes.length > 0 ? sizes.some((size) => size.available) : product.stock > 0;

  let info = display?.info ?? `Stok ${product.stock}`;
  if (sizes.length > 0) {
    info = sizes
      .filter((size) => size.available)
      .map((size) => size.size)
      .join(" ");
  } else if (product.stock <= LOW_STOCK_LIMIT) {
    info = `Sisa ${product.stock}`;
  }

  return {
    id: product.id,
    href: `/product/${product.slug}`,
    name: product.name,
    label: productLabel(product),
    image: resolveProductImage(product),
    imageRatio: display?.ratio ?? 1,
    imageZoom: display?.zoom ?? 1,
    price: formatPosterPrice(product.price),
    priceTag: formatPriceTag(product.price),
    info,
    sizes,
    inStock,
  };
}

/** Puts the listed slugs first and keeps the original order for the rest. */
function sortBySlugs(
  products: ProductWithRelations[],
  slugs: string[]
): ProductWithRelations[] {
  const rank = (product: ProductWithRelations) => {
    const index = slugs.indexOf(product.slug);
    return index === -1 ? slugs.length : index;
  };
  return [...products].sort((a, b) => rank(a) - rank(b));
}

function restockMessage(names: string[]): string {
  return `Halo Catchus, kabari kalau ${names.join(" dan ")} restock ya`;
}

function buildSoldOut(
  products: ProductWithRelations[],
  whatsapp: string | null
): SoldOutShowcase | null {
  // Two rows can describe the same shirt, so the name decides what is unique.
  const unique = new Map<string, ProductWithRelations>();
  for (const product of sortBySlugs(products, SOLD_OUT_ORDER)) {
    const label = productLabel(product);
    if (!unique.has(label)) unique.set(label, product);
  }
  const names = [...unique.keys()].slice(0, 2);
  const featured = [...unique.values()].slice(0, 2);
  if (featured.length === 0) return null;

  return {
    names,
    showModel: featured.some((product) => product.slug === CUC_CHROME),
    crossedOut: toShowcaseProduct(featured[featured.length - 1]),
    restockHref: whatsappHref(whatsapp, restockMessage(names)),
  };
}

export function buildHomeShowcase(
  products: ProductWithRelations[],
  whatsapp: string | null
): HomeShowcase {
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const isReady = (product: ProductWithRelations) =>
    toShowcaseProduct(product).inStock;
  const heroProduct = bySlug.get(HERO_SLUG);

  return {
    hero: heroProduct ? toShowcaseProduct(heroProduct) : null,
    rack: sortBySlugs(products.filter(isReady), RACK_ORDER)
      .slice(0, RACK_LIMIT)
      .map(toShowcaseProduct),
    productCount: products.length,
    lookbook: LOOKBOOK_SPOTS.flatMap((spot, index) => {
      const product = bySlug.get(spot.slug);
      if (!product) return [];
      const { slug: _slug, ...details } = spot;
      return [
        {
          ...details,
          number: index + 1,
          product: toShowcaseProduct(product),
          restockHref: whatsappHref(
            whatsapp,
            restockMessage([productLabel(product)])
          ),
        },
      ];
    }),
    soldOut: buildSoldOut(
      products.filter((product) => !isReady(product)),
      whatsapp
    ),
  };
}
