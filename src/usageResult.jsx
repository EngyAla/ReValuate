
import "./usageResult.css";

export default function UsageResult({
  product,
  result,
  onBack,
  onEvaluatePrice,
  onCombinedSummary,
}) {
  const recommendedUsage = result?.usageOutcomeLabel || "—";

  return (
    <div className="usage-result-page">

      {/* Heading */}
      <div className="usage-result-heading">
        <span>USAGE ESTIMATION</span>
        <h1>Usage prediction result</h1>
      </div>

      {/* Main Layout */}
      <div className="usage-result-layout">

        {/* Product Card */}
        <section className="usage-product-card">
          {product.image && (
            <img
              src={product.image}
              alt={product.name}
              className="usage-product-image"
            />
          )}

          <h2>{product.name}</h2>
          <p>Product evaluation</p>
        </section>

        {/* Prediction Result */}
        <section className="usage-prediction-card">

          <span className="usage-prediction-label">
            Recommended usage
          </span>

          <h2 className="recommended-usage">
            {recommendedUsage}
          </h2>

          <p className="usage-outcomes">
            Possible outcomes: Reuse, Export or Recycle.
            The model returns one outcome per item.
          </p>

          <p className="usage-description">
            The usage model recommends one outcome for
            this item using its 16 product attributes.
          </p>

          {/* Actions */}
          <div className="usage-result-actions">

            <button
              className="usage-back-button"
              onClick={onBack}
            >
              Back to Product
            </button>

            <button
              className="usage-price-button"
              onClick={onEvaluatePrice}
            >
              Evaluate Price
            </button>

            <button
              className="usage-summary-button"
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
