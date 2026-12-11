
import "./priceResult.css";

export default function PriceResult({
  product,
  result,
  onBack,
  onEvaluateUsage,
  onCombinedSummary,
}) {
  const estimatedCategory = result?.priceCategoryLabel || "—";

  return (
    <div className="price-result-page">

      <div className="price-result-heading">
        <span>PRICE ESTIMATION</span>
        <h1>Price prediction result</h1>
      </div>

      <div className="price-result-layout">

        {/* Product Card */}
        <section className="result-product-card">
          {product.image && (
            <img
              src={product.image}
              alt={product.name}
              className="result-product-image"
            />
          )}

          <h2>{product.name}</h2>
          <p>Product evaluation</p>
        </section>

        {/* Prediction Result */}
        <section className="prediction-result-card">

          <span className="prediction-label">
            Estimated price category
          </span>

          <h2 className="estimated-price">
            {estimatedCategory}
          </h2>

          {/* Price Categories */}
          <div className="price-category-bar">
            <div className={`price-category${estimatedCategory === "Less than 50" ? " active" : ""}`}>
              Less than 50
            </div>

            <div className={`price-category${estimatedCategory === "50–100" ? " active" : ""}`}>
              50–100
            </div>

            <div className={`price-category${estimatedCategory === "100–150" ? " active" : ""}`}>
              100–150
            </div>
          </div>

          <p className="prediction-description">
            The price model places this item in one of three
            price categories using its 16 product attributes.
            It does not predict an exact price.
          </p>

          {/* Actions */}
          <div className="prediction-actions">

            <button
              className="result-back-button"
              onClick={onBack}
            >
              Back to Product
            </button>

            <button
              className="evaluate-usage-button"
              onClick={onEvaluateUsage}
            >
              Evaluate Usage
            </button>

            <button
              className="combined-summary-button"
              onClick={onCombinedSummary}
            >
              Combined Summary
            </button>

          </div>
        </section>

      </div>
    </div>
  );
}
