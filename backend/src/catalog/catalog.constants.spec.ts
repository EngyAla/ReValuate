import {
  buildCatalogOptions,
  CIRCULAR_USAGES,
  circularUsageLabel,
  PRICE_CATEGORIES,
  priceCategoryLabel,
  PRODUCT_BRANDS,
  PRODUCT_CATEGORIES,
  PRODUCT_COLORS,
  PRODUCT_CUTS,
  PRODUCT_MATERIALS,
  PRODUCT_PATTERNS,
  PRODUCT_SEASONS,
  PRODUCT_SIZES,
  PRODUCT_TRENDS,
  PRODUCT_TYPES,
  RATING_SCALE,
  SMELL_LEVELS,
  STAIN_LEVELS,
  STYLE_HOLES_OPTIONS,
  HOLE_LEVELS,
} from './catalog.constants';

/**
 * These tests pin the dataset vocabularies. If one fails, a product could be
 * accepted by the API but rejected (or silently misclassified) by the models,
 * so the expectation must be changed only together with the dataset.
 */
describe('catalog constants', () => {
  const expectUniqueNonEmpty = (values: readonly string[]) => {
    expect(new Set(values).size).toBe(values.length);
    for (const value of values) {
      expect(value.trim()).toBe(value);
      expect(value.length).toBeGreaterThan(0);
    }
  };

  it('keeps the four categories', () => {
    expect([...PRODUCT_CATEGORIES]).toEqual(['Ladies', 'Children', 'Men', 'Unisex']);
  });

  it('keeps the dataset brand list intact', () => {
    expect(PRODUCT_BRANDS.length).toBe(73);
    expectUniqueNonEmpty(PRODUCT_BRANDS);
    expect(PRODUCT_BRANDS).toContain('Other');
    expect(PRODUCT_BRANDS).toContain('H&M');
    expect(PRODUCT_BRANDS).toContain('Åhléns');
    expect(PRODUCT_BRANDS).toContain("Levi'S");
    expect(PRODUCT_BRANDS).toContain('Selected Homme/Femme');
    expect(PRODUCT_BRANDS[PRODUCT_BRANDS.length - 1]).toBe('North Bend');
  });

  it('keeps the 22 garment types', () => {
    expect(PRODUCT_TYPES.length).toBe(22);
    expectUniqueNonEmpty(PRODUCT_TYPES);
    expect(PRODUCT_TYPES).toContain('Outerwear');
    expect(PRODUCT_TYPES).toContain('Tights');
  });

  it('keeps the size list in the published order', () => {
    expect([...PRODUCT_SIZES]).toEqual(['M', 'L', 'KIDS', 'S', 'XL', 'XS', 'XXL', '3XL+', 'XXS', 'ONESIZE']);
  });

  it('keeps the five seasons', () => {
    expect([...PRODUCT_SEASONS]).toEqual(['All', 'Summer', 'Spring', 'Autumn', 'Winter']);
  });

  it('keeps the 79 material compositions', () => {
    expect(PRODUCT_MATERIALS.length).toBe(79);
    expectUniqueNonEmpty(PRODUCT_MATERIALS);
    expect(PRODUCT_MATERIALS[0]).toBe('100% Cotton');
    expect(PRODUCT_MATERIALS).toContain('60% Polyester, 40% Cotton');
    expect(PRODUCT_MATERIALS[PRODUCT_MATERIALS.length - 1]).toBe('70% Acrylic, 30% Nylon');
  });

  it('keeps the multi-select colours and cuts', () => {
    expect(PRODUCT_COLORS.length).toBe(15);
    expectUniqueNonEmpty(PRODUCT_COLORS);
    expect(PRODUCT_COLORS).toContain('Multicolor');

    expect(PRODUCT_CUTS.length).toBe(11);
    expectUniqueNonEmpty(PRODUCT_CUTS);
    // The dataset spells it with a capital C; the mapper must not "fix" it.
    expect(PRODUCT_CUTS).toContain('C-Collar');
  });

  it('keeps the pattern and trend vocabularies', () => {
    expect(PRODUCT_PATTERNS.length).toBe(15);
    expectUniqueNonEmpty(PRODUCT_PATTERNS);
    expect(PRODUCT_PATTERNS).toContain('No Pattern');

    expect([...PRODUCT_TRENDS]).toEqual(['No Trend', 'Denim', 'Sports', '80S', '90S', 'Leather', '70S']);
  });

  it('keeps the three damage levels per column', () => {
    expect([...STAIN_LEVELS]).toEqual(['No Stains', 'Minor', 'Major']);
    expect([...SMELL_LEVELS]).toEqual(['No Smell', 'Minor', 'Major']);
    expect([...HOLE_LEVELS]).toEqual(['No Holes', 'Minor', 'Major']);
  });

  it('keeps the 1..5 rating scale and the boolean style-holes control', () => {
    expect([...RATING_SCALE]).toEqual([1, 2, 3, 4, 5]);
    expect(STYLE_HOLES_OPTIONS).toEqual([
      { value: true, label: 'Yes' },
      { value: false, label: 'No' },
    ]);
  });

  it('exposes every dropdown the Add Product screen needs', () => {
    const options = buildCatalogOptions();

    expect(Object.keys(options).sort()).toEqual(
      [
        'brand',
        'category',
        'circularUsage',
        'colors',
        'condition',
        'cut',
        'holes',
        'material',
        'pattern',
        'pilling',
        'priceCategory',
        'season',
        'size',
        'smell',
        'stains',
        'styleHoles',
        'trend',
        'type',
      ].sort(),
    );

    for (const list of Object.values(options)) {
      expect(Array.isArray(list)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
    }

    expect(options.condition.map((option) => option.value)).toEqual([1, 2, 3, 4, 5]);
    expect(options.styleHoles.map((option) => option.value)).toEqual([true, false]);
  });

  it('labels the ML outputs without losing the en dash', () => {
    expect(PRICE_CATEGORIES.map((option) => option.label)).toEqual([
      'Less than 50',
      '50–100',
      '100–150',
    ]);
    expect(CIRCULAR_USAGES.map((option) => option.value)).toEqual(['REUSE', 'EXPORT', 'RECYCLE']);

    expect(priceCategoryLabel('FROM_100_TO_150')).toBe('100–150');
    expect(circularUsageLabel('EXPORT')).toBe('Export');
    expect(priceCategoryLabel('UNKNOWN')).toBe('UNKNOWN');
  });
});
