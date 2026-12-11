const FAVORITES_KEY = "revaluate.savedProducts";

export function readSavedProducts() {
  try {
    const stored = window.localStorage.getItem(FAVORITES_KEY);
    if (!stored) return { products: [], errorMessage: "" };

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      throw new Error("Saved favorites have an invalid format.");
    }

    return {
      products: parsed.filter(
        (product) =>
          product &&
          (typeof product.id === "string" || typeof product.id === "number")
      ),
      errorMessage: "",
    };
  } catch (error) {
    return {
      products: [],
      errorMessage: error.message || "Unable to load saved favorites.",
    };
  }
}

export function writeSavedProducts(products) {
  window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(products));
}

export function toggleSavedProduct(products, product) {
  return products.some((saved) => saved.id === product.id)
    ? products.filter((saved) => saved.id !== product.id)
    : [...products, product];
}
