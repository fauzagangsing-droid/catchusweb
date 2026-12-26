import type { StaticImageData } from "next/image";
import { formatRupiah, resolveProductImage } from "@/lib/adapters";
import { safeNavigationHref } from "@/lib/safe-url";
import { normalizeWhatsAppPhone } from "@/lib/whatsapp";
import detailPhoto from "@/public/jalanan/foto-jeruji.jpg";
import cucModel from "@/public/jalanan/model-cuc-chrome.webp";
import rulerModel from "@/public/jalanan/model-ruler-penuh.webp";
import type { ProductSize, ProductWithRelations } from "@/types/database";

/**
 * Presentation settings for the storefront. Only wording, order and picture
 * framing live here. Price, stock, sizes and photos always come from the
 * product data.
 */
export interface ShowcaseArt {
  src: StaticImageData;
  alt: string;
}

export type PosterColor = "red" | "paper" | "blue";

interface ProductDisplay {
  /** Short name for posters. Falls back to a cleaned-up product name. */
  label: string;
  /** Extra line on the poster, shown when there are no sizes to list. */
  info?: string;
  color?: PosterColor;
  /** Selling line on the product page while there is no short description. */
  note?: string;
  /** Headline on the product page, one entry per line. */
  headline?: string[];
  /** Headline size in vw on wide and on narrow screens. */
  headlineSize?: [wide: number, narrow: number];
  /** Cut-out person on the product page, instead of the store photo. */
  model?: ShowcaseArt;
  /** Extra picture taped to the product page. */
  extraPhoto?: ShowcaseArt;
  /** Graffiti next to the product. Low or empty stock replaces it. */
  tag?: string;
}

const RULER = "catchus-club-f-ck-the-ruler";
const HOODIE = "hoodie-catchus";
const BEANIE = "beanie-hat-catchus-inverted-cross-knit-cotton-rajut";
const CUC_CHROME = "catchus-cuc-chrome";
const GREAT_PROGRESS = "Catchus-club-the-great-progress-tshirt";
const ARCTIC_BUBBLE = "catchus-club-arctic-bubble-tshirt-boxy";
const SEEN_BY_THE_WORLD = "catchus-club-seen-by-the-world-tshiry-boxy";

const PRODUCT_DISPLAY: Record<string, ProductDisplay> = {
  [RULER]: {
    label: "Ruler tee",
    color: "red",
    note: "Boxy, hitam pekat. Cotton 16s 100%, sablon plastisol yang nggak bikin gerah.",
    headline: ["F*ck", "the", "ruler"],
    headlineSize: [21, 39],
    model: { src: rulerModel, alt: "Model pakai kaos F*CK THE RULER, tangan di kepala" },
    tag: "boxy fit",
  },
  [HOODIE]: {
    label: "Hoodie",
    info: "330 GSM, oversize",
    color: "paper",
    note: "Oversize, fleece 330 GSM.",
    headline: ["Hoo", "die"],
    headlineSize: [33, 60],
    extraPhoto: { src: detailPhoto, alt: "Punggung hoodie Catchus dari balik jeruji" },
    tag: "oversize",
  },
  [BEANIE]: {
    label: "Beanie",
    color: "blue",
    note: "Beanie rajut hitam, logo Inverted Cross di depan.",
    headline: ["Bea", "nie"],
    headlineSize: [33, 62],
  },
  [CUC_CHROME]: {
    label: "C.U.C CHROME",
    model: { src: cucModel, alt: "Model pakai kaos C.U.C CHROME" },
    tag: "boxy fit",
  },
  [GREAT_PROGRESS]: { label: "The Great Progress" },
  [ARCTIC_BUBBLE]: { label: "Arctic Bubble", tag: "boxy fit" },
  [SEEN_BY_THE_WORLD]: {
    label: "Seen By The World",
    headline: ["Seen by", "the world"],
  },
};

interface PhotoFraming {
  /** The same photo without its background. */
  cutout?: string;
  /** Width divided by height of the visible picture. */
  ratio?: number;
  /** Enlarges photos that have a wide empty margin around the product. */
  zoom?: number;
}

/**
 * Framing per photo, by file name. It belongs to the photo and not to the
 * product, so a new photo uploaded in the admin is never shown with it.
 */
const PHOTO_FRAMING: Record<string, PhotoFraming> = {
  // Ruler tee, uploaded on a white background.
  "d1fbe2de-a251-4ae3-be27-8849fe4e4de7.webp": {
    cutout: "/jalanan/produk-ruler.webp",
    ratio: 804 / 628,
  },
  // Arctic Bubble and Seen By The World, uploaded on a white background.
  "03bb80ae-c0be-4895-8717-70a16af974cf.webp": {
    cutout: "/jalanan/produk-arctic-bubble.webp",
    ratio: 880 / 748,
  },
  "0cba411a-0d9b-40cd-8299-8b7d298fd45f.webp": {
    cutout: "/jalanan/produk-seen-by-the-world.webp",
    ratio: 631 / 491,
  },
  // Hoodie, already transparent.
  "4d88defa-5a7f-4cd1-b483-606535093030.png": { ratio: 763 / 774, zoom: 1.45 },
  "beanie.png": { ratio: 713 / 624, zoom: 1.5 },
  "baju4.png": { zoom: 1.12 },
  "baju5.png": { zoom: 1.45 },
  "baju10.png": { zoom: 1.3 },
  "baju11.png": { zoom: 1.22 },
};

/** The model in the hero poster wears this product. */
const HERO_SLUG = RULER;
/** Shown first on the rack while in stock. Other products follow, newest first. */
const RACK_ORDER = [RULER, HOODIE, BEANIE];
const RACK_LIMIT = 3;
/** Named first in the sold-out section while they are out of stock. */
const SOLD_OUT_ORDER = [CUC_CHROME, GREAT_PROGRESS];
const LOW_STOCK_LIMIT = 5;
/** Products suggested at the bottom of a product page. */
const COMPLETE_LIMIT = 2;
const POSTER_COLORS: PosterColor[] = ["red", "paper", "blue"];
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
  /** The picture has no background and can lie directly on a poster. */
  isCutout: boolean;
  price: string;
  priceTag: string;
  /** Previous price and discount, while the product is on sale. */
  sale: { price: string; discount: string } | null;
  featured: boolean;
  color: PosterColor | null;
  stock: number;
  info: string;
  sizes: SizeOption[];
  inStock: boolean;
  isLowStock: boolean;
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

/** "0,3 kg" */
export function formatWeight(kilograms: number): string {
  return `${kilograms.toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg`;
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
    .replace(/\b(boxy\s+)?t-?shirt(\s+boxy)?\b/gi, " ")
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

/** The photo to show for an image from the product data, with its framing. */
export function framePhoto(url: string) {
  const framing = PHOTO_FRAMING[url.slice(url.lastIndexOf("/") + 1)];
  return {
    image: framing?.cutout ?? url,
    imageRatio: framing?.ratio ?? 1,
    imageZoom: framing?.zoom ?? 1,
    // The catalogue pictures that ship with the site are all transparent.
    isCutout: Boolean(framing) || url.startsWith("/images/"),
  };
}

function toShowcaseProduct(product: ProductWithRelations): ShowcaseProduct {
  const display = PRODUCT_DISPLAY[product.slug];
  const { compare_price: comparePrice, price } = product;
  // The admin can mark a product as sold out while it still has stock.
  const isOnSale = product.status === "active";
  const sizes = product.product_size_inventory
    .filter((size) => size.is_enabled)
    .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size))
    .map((size) => ({ size: size.size, available: isOnSale && size.stock > 0 }));
  const inStock =
    sizes.length > 0 ? sizes.some((size) => size.available) : isOnSale && product.stock > 0;

  const isLowStock = inStock && product.stock <= LOW_STOCK_LIMIT;

  let info = display?.info ?? `Stok ${product.stock}`;
  if (sizes.length > 0) {
    info = sizes
      .filter((size) => size.available)
      .map((size) => size.size)
      .join(" ");
  } else if (isLowStock) {
    info = `Sisa ${product.stock}`;
  }

  return {
    id: product.id,
    href: `/product/${product.slug}`,
    name: product.name,
    label: productLabel(product),
    ...framePhoto(resolveProductImage(product)),
    price: formatPosterPrice(price),
    priceTag: formatPriceTag(price),
    sale:
      comparePrice && comparePrice > price
        ? {
            price: formatPosterPrice(comparePrice),
            discount: `${Math.round((1 - price / comparePrice) * 100)}%`,
          }
        : null,
    featured: product.featured,
    color: display?.color ?? null,
    stock: product.stock,
    info,
    sizes,
    inStock,
    isLowStock,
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

export interface ProductPageShowcase {
  product: ShowcaseProduct;
  headline: string[];
  headlineSize: [wide: number, narrow: number];
  model: ShowcaseArt | null;
  extraPhoto: ShowcaseArt | null;
  note: string | null;
  tag: string;
  restockHref: string | null;
  suggestions: ShowcaseProduct[];
}

/** Breaks a name into poster lines that are about as wide as its longest word. */
function splitHeadline(label: string): string[] {
  const words = label.split(" ").filter((word) => word !== "-");
  const lineLength = Math.max(...words.map((word) => word.length)) + 1;
  return words.reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length <= lineLength) {
      return [...lines.slice(0, -1), `${last} ${word}`];
    }
    return [...lines, word];
  }, []);
}

const HEADLINE_LINE_HEIGHT = 0.9;

/** Approximate width of a line in the headline font, in em. */
function headlineWidth(line: string): number {
  return Array.from(line).reduce((width, letter) => {
    if (/[mw]/i.test(letter)) return width + 0.64;
    return width + (/[\s.,'i-]/i.test(letter) ? 0.25 : 0.46);
  }, 0);
}

/** Largest headline that stays inside its part of the poster, in vw. */
function fitHeadline(lines: string[]): [number, number] {
  const width = Math.max(...lines.map(headlineWidth));
  const height = lines.length * HEADLINE_LINE_HEIGHT;
  return [
    Math.min(56 / width, 57 / height, 33),
    Math.min(90 / width, 115 / height, 60),
  ];
}

function resolveTag(product: ShowcaseProduct, tag: string | undefined): string {
  if (!product.inStock) return "habis";
  if (product.isLowStock) return `sisa ${product.stock}`;
  return tag ?? "ready";
}

function buildSuggestions(
  products: ProductWithRelations[],
  current: ProductWithRelations
): ShowcaseProduct[] {
  const others = sortBySlugs(products, RACK_ORDER)
    .filter((product) => product.id !== current.id)
    .map(toShowcaseProduct);
  // Sold-out products only fill the gaps.
  return [
    ...others.filter((product) => product.inStock),
    ...others.filter((product) => !product.inStock),
  ]
    .slice(0, COMPLETE_LIMIT)
    .map((product, index) => ({
      ...product,
      color: product.color ?? POSTER_COLORS[index],
    }));
}

export function buildProductPageShowcase(
  current: ProductWithRelations,
  products: ProductWithRelations[],
  whatsapp: string | null
): ProductPageShowcase {
  const display = PRODUCT_DISPLAY[current.slug];
  const product = toShowcaseProduct(current);
  const summary = current.short_description?.trim();
  const headline = display?.headline ?? splitHeadline(product.label);

  return {
    product,
    headline,
    headlineSize: display?.headlineSize ?? fitHeadline(headline),
    model: display?.model ?? null,
    extraPhoto: display?.extraPhoto ?? null,
    // Several products repeat their own name as the short description.
    note: summary && summary !== current.name ? summary : display?.note ?? null,
    tag: resolveTag(product, display?.tag),
    restockHref: whatsappHref(whatsapp, restockMessage([product.label])),
    suggestions: buildSuggestions(products, current),
  };
}

export interface CatalogShowcase {
  /** Title lines on narrow screens. Wide screens join them on one line. */
  titleLines: string[];
  titleSize: [wide: number, narrow: number];
  ready: ShowcaseProduct[];
  soldOut: ShowcaseProduct[];
}

export function buildCatalogShowcase(
  title: string,
  products: ProductWithRelations[]
): CatalogShowcase {
  const titleLines = splitHeadline(title);
  const catalog = sortBySlugs(products, RACK_ORDER).map(toShowcaseProduct);

  return {
    titleLines,
    titleSize: [
      Math.min(92 / headlineWidth(title), 26),
      Math.min(90 / Math.max(...titleLines.map(headlineWidth)), 36),
    ],
    ready: catalog
      .filter((product) => product.inStock)
      .map((product, index) => ({
        ...product,
        color: product.color ?? POSTER_COLORS[index % POSTER_COLORS.length],
      })),
    soldOut: catalog.filter((product) => !product.inStock),
  };
}
