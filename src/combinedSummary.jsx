
import "./combinedSummary.css";

const attributeGroups = [
  [
    ["Cut", "cut"],
    ["Condition", "condition"],
    ["Size", "size"],
    ["Category", "category"],
  ],
  [
    ["Stains", "stains"],
    ["Pattern", "pattern"],
    ["Holes", "holes"],
    ["Brand", "brand"],
  ],
  [
    ["Smell", "smell"],
    ["Material", "material"],
    ["Colors", "colors"],
    ["Type", "type"],
  ],
  [
    ["Season", "season"],
    ["Pilling", "pilling"],
    ["Trend", "trend"],
    ["Style holes", "styleHoles"],
  ],
];

export default function CombinedSummary({
  product,
  result,
  saving = false,
  errorMessage = "",
  onBack,
  onEdit,
  onSave,
}) {
  const attributes = result?.attributes || product.attributes || product;
  const priceCategory = result?.price?.priceCategoryLabel || "—";
  const usageOutcome = result?.usage?.usageOutcomeLabel || "—";

  return (
    <main className="combined-summary-page">

      <div className="combined-summary-heading">
        <span>PREDICTION RESULTS</span>
        <h1>Evaluation summary</h1>
        <p>
          Two separate models evaluated this item.
          Price estimation and usage estimation are independent results.
        </p>
      </div>

      <div className="combined-summary-layout">

        {/* Product Card */}
        <section className="summary-product-card">
          {product.image && <img src={product.image} alt={product.name} />}

          <h2>{product.name}</h2>

          <div className="summary-product-details">
            <span>Brand</span>
            <strong>{attributes.brand || "Brand name"}</strong>

            <span>Condition</span>
            <strong>{attributes.condition || product.condition}</strong>
          </div>

          <p className="summary-product-note">
            Values are filled from the saved product and prediction response.
          </p>
        </section>

        <div className="summary-results-column">

          {/* Prediction Cards */}
          <div className="summary-prediction-cards">

            {/* Price */}
            <section className="summary-prediction-card">
              <div className="summary-card-top">
                <span>PRICE ESTIMATION</span>
                <small>Classification</small>
              </div>

              <p className="summary-result-label">
                Estimated price category
              </p>

              <h2>{priceCategory}</h2>

              <div className="summary-price-categories">
                <span className={priceCategory === "Less than 50" ? "active" : ""}>Less than 50</span>
                <span className={priceCategory === "50–100" ? "active" : ""}>50–100</span>
                <span className={priceCategory === "100–150" ? "active" : ""}>100–150</span>
              </div>

              <p>
                The price model assigns the item to one of three
                price categories. It does not predict an exact price.
              </p>
            </section>

            {/* Usage */}
            <section className="summary-prediction-card">
              <div className="summary-card-top">
                <span>USAGE ESTIMATION</span>
                <small>Classification</small>
              </div>

              <p className="summary-result-label">
                Recommended usage
              </p>

              <h2>{usageOutcome}</h2>

              <p>
                Possible outcomes: Reuse, Export or Recycle.
                The model returns one outcome for this item.
              </p>

              <p>
                Based on the item’s 16 product attributes.
              </p>
            </section>

          </div>

          {/* Product Attributes */}
          <section className="summary-attributes-card">

            <h3>Product attributes · 16 model inputs</h3>

            <div className="summary-attributes-grid">
              {attributeGroups.map((group, index) => (
                <div className="summary-attribute-column" key={index}>
                  {group.map(([label, key]) => (
                    <div className="summary-attribute" key={key}>
                      <span>{label}</span>
                      <strong>{attributes[key] ?? "—"}</strong>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <p>
              Offline model inputs only. Product images are not used by the models.
            </p>

          </section>

        </div>
      </div>

      {/* Actions */}
      <div className="summary-actions">
        {errorMessage && <p className="summary-save-error" role="alert">{errorMessage}</p>}
        <button className="summary-back-button" onClick={onBack}>
          Back to Product
        </button>

        <button className="summary-edit-button" onClick={onEdit}>
          Edit Product
        </button>

        <button className="summary-save-button" onClick={onSave} disabled={saving}>
          {saving ? "Saving..." : "Save Evaluation"}
        </button>
      </div>

    </main>
  );
}
