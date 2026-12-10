/**
 * The closed vocabularies of the 16 model inputs, exactly as published by the
 * ML team for the ReValuate dataset.
 *
 * This file is the single source of truth: DTO validation, `GET /catalog/options`
 * and the product-to-ML mapper all read from here, so a value can never be
 * accepted at the edge, stored in the database and then rejected by the model.
 *
 * The dataset labels are used verbatim as stored values (`"H&M"`,
 * `"100% Cotton"`, `"3XL+"`). The API therefore never rewrites a value before
 * it is sent to the model, which removes a whole class of token/label drift.
 */

export interface CatalogOption<T = string> {
  value: T;
  label: string;
}

/** Model input #1 — exhaustive. */
export const PRODUCT_CATEGORIES = ['Ladies', 'Children', 'Men', 'Unisex'] as const;

/** Model input #2 — the 73 dataset brands, in dataset order. */
export const PRODUCT_BRANDS = [
  'Other',
  'H&M',
  'Lindex',
  'Kappahl',
  'Gina Tricot',
  'Lager 157',
  'Zara',
  'Isolde',
  'Dressman',
  'Lidl',
  'Esprit',
  'Vero Moda',
  'Cubus',
  'Indiska',
  'Only',
  'Basic U',
  'Ica',
  'Shein',
  'Soya/Soyaconcept',
  'Adidas',
  'Nike',
  'Vila',
  'Skill',
  'New Yorker',
  'Bikbok',
  'Stadium',
  'Jack And Jones',
  'Åhléns',
  'Flash',
  'Ellos',
  'Monki',
  'Name It',
  'On The Peak',
  "Levi'S",
  'Free Quent',
  'Polarn Och Pyret',
  'Cellbes',
  'Cappuchini',
  'Park Lane',
  'Clique',
  'Gant',
  'Na-Kd',
  'Joy',
  'Puma',
  'Mango',
  'Brandtex',
  'Newbody',
  'Weekday',
  'Intersport',
  'Stockhlm',
  'Saint Tropez',
  'Street One',
  'Miss Milla',
  'Dobber',
  'Gudrun Sjödén',
  'Craft',
  'Everest',
  'Lee',
  'Gap',
  'Nly Trend',
  'Polo',
  'Primark',
  'And Other Stories',
  'Mexx',
  'Black Story',
  'High Mountain',
  'Pieces',
  'Selected Homme/Femme',
  'Abercrombie & Fitch',
  'Masai',
  'Denim Day',
  'Disney',
  'North Bend',
] as const;

/** Model input #3 — the 22 dataset garment types. */
export const PRODUCT_TYPES = [
  'Top',
  'T-Shirt',
  'Trousers',
  'Sweater',
  'Dress',
  'Shirt',
  'Jeans',
  'Blouse',
  'Tank Top',
  'Shorts',
  'Cardigan',
  'Jacket',
  'Skirt',
  'Hoodie',
  'Tights',
  'Outerwear',
  'Blazer',
  'Vest',
  'Tunic',
  'Pajamas',
  'Nightgown',
  'Robe',
] as const;

/** Model input #4 — dataset order is significant for the UI. */
export const PRODUCT_SIZES = [
  'M',
  'L',
  'KIDS',
  'S',
  'XL',
  'XS',
  'XXL',
  '3XL+',
  'XXS',
  'ONESIZE',
] as const;

/** Model input #5 — exhaustive. */
export const PRODUCT_SEASONS = ['All', 'Summer', 'Spring', 'Autumn', 'Winter'] as const;

/** Model input #6 — the 79 dataset material compositions. */
export const PRODUCT_MATERIALS = [
  '100% Cotton',
  '100% Polyester',
  '100% Viscose',
  'Other',
  '60% Polyester, 40% Cotton',
  '100% Nylon',
  '80% Cotton, 20% Polyester',
  '100% Acrylic',
  '60% Cotton, 40% Polyester',
  '50% Cotton, 50% Polyester',
  '70% Polyester, 30% Cotton',
  '70% Cotton, 30% Viscose',
  '70% Cotton, 30% Polyester',
  '80% Polyester, 20% Cotton',
  '60% Cotton, 40% Viscose',
  '70% Viscose, 30% Polyester',
  '100% Wool',
  '80% Viscose, 20% Polyester',
  '90% Cotton, 10% Elastane',
  '50% Cotton, 50% Viscose',
  '60% Viscose, 40% Nylon',
  '100% Silk',
  '50% Acrylic, 50% Cotton',
  '70% Viscose, 30% Nylon',
  '60% Acrylic, 40% Cotton',
  '50% Nylon, 50% Viscose',
  '70% Cotton, 30% Nylon',
  '80% Viscose, 20% Nylon',
  '60% Viscose, 40% Cotton',
  '80% Cotton, 20% Nylon',
  '90% Polyester, 10% Elastane',
  '80% Cotton, 20% Acrylic',
  '60% Cotton, 40% Nylon',
  '70% Viscose, 30% Cotton',
  '80% Cotton, 20% Viscose',
  '60% Cotton, 40% Acrylic',
  '80% Polyester, 20% Elastane',
  '60% Acrylic, 40% Wool',
  '50% Cotton, 50% Nylon',
  '90% Cotton, 10% Polyester',
  '80% Polyester, 20% Acrylic',
  '60% Polyester, 40% Wool',
  '80% Cotton, 20% Elastane',
  '90% Cotton, 10% Viscose',
  '90% Viscose, 10% Elastane',
  '50% Polyester, 50% Wool',
  '70% Acrylic, 30% Cotton',
  '80% Nylon, 20% Polyester',
  '70% Nylon, 30% Polyester',
  '60% Nylon, 40% Viscose',
  '80% Acrylic, 20% Polyester',
  '50% Nylon, 50% Polyester',
  '80% Acrylic, 20% Cotton',
  '60% Nylon, 40% Polyester',
  '60% Acrylic, 40% Polyester',
  '70% Acrylic, 30% Wool',
  '50% Polyester, 50% Viscose',
  '70% Polyester, 30% Viscose',
  '80% Viscose, 20% Cotton',
  '50% Acrylic, 50% Wool',
  '80% Polyester, 20% Nylon',
  '50% Acrylic, 50% Polyester',
  '80% Cotton, 20% Wool',
  '80% Acrylic, 20% Nylon',
  '60% Nylon, 40% Cotton',
  '70% Polyester, 30% Nylon',
  '70% Nylon, 30% Cotton',
  '50% Cotton, 50% Wool',
  '80% Wool, 20% Cotton',
  '60% Polyester, 40% Nylon',
  '80% Wool, 20% Acrylic',
  '90% Nylon, 10% Elastane',
  '70% Acrylic, 30% Polyester',
  '90% Polyester, 10% Cotton',
  '70% Polyester, 30% Wool',
  '70% Cotton, 30% Acrylic',
  '70% Polyester, 30% Acrylic',
  '60% Polyester, 40% Viscose',
  '70% Acrylic, 30% Nylon',
] as const;

/** Model input #7 — individual colour labels; a product may carry several. */
export const PRODUCT_COLORS = [
  'Black',
  'Other',
  'Blue',
  'White',
  'Grey',
  'Pink',
  'Beige',
  'Green',
  'Red',
  'Brown',
  'Purple',
  'Multicolor',
  'Yellow',
  'Orange',
  'Turquoise',
] as const;

/** Model input #8 — individual cut labels; a product may carry several. */
export const PRODUCT_CUTS = [
  'Regular',
  'C-Collar',
  'Tight',
  'V-Collar',
  'Loose',
  'Cropped',
  'Turtle Neck',
  'Other',
  'Long',
  'Oversize',
  'Collar',
] as const;

/** Model input #9 — exhaustive per the dataset. */
export const PRODUCT_PATTERNS = [
  'No Pattern',
  'Other',
  'Floral Print',
  'Striped',
  'Logo Print',
  'Plain',
  'Animal Print',
  'Checkered Print',
  'Geometric Print',
  'Lace',
  'Embroidered',
  'Dots',
  'Glitter',
  'Transparent',
  'Metallic',
] as const;

/** Model input #10 — exhaustive per the dataset. */
export const PRODUCT_TRENDS = ['No Trend', 'Denim', 'Sports', '80S', '90S', 'Leather', '70S'] as const;

/** Model input #13 — the labels differ per column, so each has its own list. */
export const STAIN_LEVELS = ['No Stains', 'Minor', 'Major'] as const;

/** Model input #14 */
export const SMELL_LEVELS = ['No Smell', 'Minor', 'Major'] as const;

/** Model input #16 */
export const HOLE_LEVELS = ['No Holes', 'Minor', 'Major'] as const;

/** Model inputs #12 (`condition`) and #15 (`pilling`) — both use the same 1..5 scale. */
export const RATING_SCALE = [1, 2, 3, 4, 5] as const;

/** Model input #11 — the UI renders a Yes/No control, the model expects a boolean. */
export const STYLE_HOLES_OPTIONS: ReadonlyArray<CatalogOption<boolean>> = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
];

/**
 * ML outputs are the only values that are stored as codes instead of labels:
 * they are a closed set of three per model, and keeping them as codes means the
 * en dash in "50–100" never has to be compared in SQL.
 */
export const PRICE_CATEGORIES: ReadonlyArray<CatalogOption<string>> = [
  { value: 'UNDER_50', label: 'Less than 50' },
  { value: 'FROM_50_TO_100', label: '50–100' },
  { value: 'FROM_100_TO_150', label: '100–150' },
];

export const CIRCULAR_USAGES: ReadonlyArray<CatalogOption<string>> = [
  { value: 'REUSE', label: 'Reuse' },
  { value: 'EXPORT', label: 'Export' },
  { value: 'RECYCLE', label: 'Recycle' },
];

const toOptions = (values: readonly string[]): CatalogOption[] =>
  values.map((value) => ({ value, label: value }));

/** Resolves a stored ML output code to the label the screens render. */
export const labelFor = (
  options: ReadonlyArray<CatalogOption<string>>,
  value: string,
): string => options.find((option) => option.value === value)?.label ?? value;

export const priceCategoryLabel = (value: string): string => labelFor(PRICE_CATEGORIES, value);

export const circularUsageLabel = (value: string): string => labelFor(CIRCULAR_USAGES, value);

/** The exact payload of `GET /catalog/options`. */
export const buildCatalogOptions = () => ({
  category: toOptions(PRODUCT_CATEGORIES),
  brand: toOptions(PRODUCT_BRANDS),
  type: toOptions(PRODUCT_TYPES),
  size: toOptions(PRODUCT_SIZES),
  season: toOptions(PRODUCT_SEASONS),
  material: toOptions(PRODUCT_MATERIALS),
  colors: toOptions(PRODUCT_COLORS),
  cut: toOptions(PRODUCT_CUTS),
  pattern: toOptions(PRODUCT_PATTERNS),
  trend: toOptions(PRODUCT_TRENDS),
  stains: toOptions(STAIN_LEVELS),
  smell: toOptions(SMELL_LEVELS),
  holes: toOptions(HOLE_LEVELS),
  condition: RATING_SCALE.map((value) => ({ value, label: String(value) })),
  pilling: RATING_SCALE.map((value) => ({ value, label: String(value) })),
  styleHoles: STYLE_HOLES_OPTIONS,
  priceCategory: PRICE_CATEGORIES,
  circularUsage: CIRCULAR_USAGES,
});

export type CatalogOptions = ReturnType<typeof buildCatalogOptions>;

/** Message used by every vocabulary validator, so 73 brands never bloat a 400 body. */
export const VOCABULARY_MESSAGE = 'must be one of the values returned by GET /catalog/options';
