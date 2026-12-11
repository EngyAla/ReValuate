import "./evaluationLoading.css";

export default function EvaluationLoading({ product }) {
  return (
    <main className="evaluation-loading-page">
      <section className="evaluation-loading-card" aria-live="polite">
        {product.image ? (
          <img src={product.image} alt={product.name} />
        ) : (
          <div className="evaluation-loading-image-placeholder" aria-hidden="true" />
        )}
        <h1>{product.name}</h1>

        <div className="evaluation-loading-message">
          <strong>Analyzing your clothing item...</strong>
          <p>Price and usage are evaluated by two separate models.</p>
        </div>

        <p className="evaluation-loading-note">
          Demo loading state. No live model response is connected in this prototype.
        </p>
      </section>
    </main>
  );
}
