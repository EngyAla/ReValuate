import "./evaluation.css";

export default function Evaluation({
  product,
  onBack,
  onEvaluatePrice,
  onEvaluateUsage,
  onEvaluateBoth,
}) {
  return (
    <main className="evaluation-page">
      <div className="evaluation-heading">
        <span className="evaluation-eyebrow">EVALUATE PRODUCT</span>
        <h1>Choose an evaluation</h1>
        <p>
          Price and usage come from two separate models.
          Run one, or run both.
        </p>
      </div>

      <div className="evaluation-layout">
        <section className="evaluation-product-card">
          {product.image && <img src={product.image} alt={product.name} />}

          <div className="evaluation-product-info">
            <h2>{product.name}</h2>
            <p>
              {product.brand || "Brand not specified"} ·
              {" "}Size {product.size} · {product.condition}
            </p>
          </div>
        </section>

        <section className="evaluation-options">
          <article className="evaluation-option">
            <div>
              <span>PRICE ESTIMATION</span>
              <p>
                Predicts one price category: Less than 50,
                50–100 or 100–150. It does not give an exact price.
              </p>
            </div>

            <button onClick={onEvaluatePrice}>
              Evaluate Price
            </button>
          </article>

          <article className="evaluation-option">
            <div>
              <span>USAGE ESTIMATION</span>
              <p>
                Predicts one recommended usage:
                Reuse, Export or Recycle.
              </p>
            </div>

            <button onClick={onEvaluateUsage}>
              Evaluate Usage
            </button>
          </article>

          <article className="evaluation-option both-option">
            <div>
              <span>BOTH MODELS</span>
              <p>
                Runs both models separately and shows a
                combined summary with two independent results.
              </p>
            </div>

            <button onClick={onEvaluateBoth}>
              Evaluate Both
            </button>
          </article>

          <p className="evaluation-disclaimer">
            Models use the 16 product attributes only.
            Product images are not used.
          </p>

          <button className="evaluation-back" onClick={onBack}>
            ← Back to Product Details
          </button>
        </section>
      </div>
    </main>
  );
}
