function displayValue(value) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return Array.isArray(value) ? value.join(", ") : value ?? "";
}

export function normalizeCatalogOption(option) {
  const hasOptionValue =
    option !== null &&
    typeof option === "object" &&
    Object.prototype.hasOwnProperty.call(option, "value");
  const rawValue = hasOptionValue ? option.value : option;
  const rawLabel = hasOptionValue ? option.label : rawValue;
  const value =
    typeof rawValue === "boolean"
      ? rawValue
        ? "Yes"
        : "No"
      : String(rawValue ?? "");

  return {
    value,
    label: String(rawLabel ?? value),
  };
}

export function normalizeProduct(product) {
  const attributes = product?.attributes || {};
  const seller = product?.seller || null;
  const coverImage =
    product?.coverImageUrl ||
    product?.images?.find((image) => image?.url || image?.imageUrl)?.url ||
    product?.images?.find((image) => image?.imageUrl)?.imageUrl ||
    product?.image ||
    "";

  return {
    ...product,
    image: coverImage,
    price: null,
    category: attributes.category || product?.category || "",
    brand: attributes.brand || product?.brand || "",
    type: attributes.type || product?.type || "",
    size: attributes.size || product?.size || "",
    condition: attributes.condition
      ? `Condition ${attributes.condition}`
      : product?.condition || "",
    seller,
    sellerName:
      typeof seller === "string"
        ? seller
        : seller?.displayName || seller?.fullName || "",
    attributes: Object.fromEntries(
      Object.entries(attributes).map(([key, value]) => [key, displayValue(value)])
    ),
  };
}

export function normalizeEvaluation(entry) {
  const product = entry?.product || {};
  const productId = product.id || entry?.productId || "";
  const evaluatedAt = entry?.evaluatedAt
    ? new Date(entry.evaluatedAt).toLocaleDateString()
    : "";

  return {
    ...entry,
    productId,
    name: product.name || entry?.productName || "Evaluated product",
    image: product.coverImageUrl || product.image || "",
    priceCategory: entry?.priceCategoryLabel || entry?.priceCategory || "—",
    usage: entry?.usageOutcomeLabel || entry?.usageOutcome || "—",
    evaluatedAt,
  };
}

export function buildProductPayload(product) {
  const attributes = product.attributes || {};
  const toArray = (value) =>
    Array.isArray(value)
      ? value
      : String(value || "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

  return {
    name: product.name.trim(),
    category: attributes.category || product.category,
    brand: attributes.brand || product.brand,
    type: attributes.type || product.type,
    size: attributes.size || product.size,
    season: attributes.season,
    material: attributes.material,
    colors: toArray(attributes.colors),
    cut: toArray(attributes.cut),
    pattern: attributes.pattern,
    trend: attributes.trend,
    styleHoles:
      typeof attributes.styleHoles === "boolean"
        ? attributes.styleHoles
        : attributes.styleHoles === "Yes",
    condition: Number(attributes.condition || product.condition),
    stains: attributes.stains,
    smell: attributes.smell,
    pilling: Number(attributes.pilling),
    holes: attributes.holes,
  };
}

export function normalizeProfile(profile) {
  return {
    id: profile.id,
    fullName: profile.fullName || "",
    email: profile.email || "",
    city: profile.city || "",
    country: profile.country || "",
    profileImageUrl: profile.profileImageUrl || "",
    roleLabel: profile.roleLabel || "",
  };
}
