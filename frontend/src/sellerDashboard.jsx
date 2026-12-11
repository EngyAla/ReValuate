import "./sellerDashboard.css";
import StatusPanel from "./statusPanel";

const usageOptions = ["Reuse", "Export", "Recycle"];
const priceOptions = ["Less than 50", "50–100", "100–150"];

function getCount(items, predicate) {
  return items.filter(predicate).length;
}

function Distribution({ title, options, getValue, items, primaryOption }) {
  const counts = options.map((option) => getCount(items, (item) => getValue(item) === option));
  const maximum = Math.max(...counts, 1);

  return (
    <section className="dashboard-panel dashboard-distribution">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="dashboard-no-data">No analytics data yet.</p>
      ) : options.map((option, index) => (
        <div className="dashboard-bar-row" key={option}>
          <span>{option}</span>
          <div className="dashboard-bar-track">
            <div
              className={`dashboard-bar-fill${option === primaryOption ? " primary" : ""}`}
              style={{ width: `${(counts[index] / maximum) * 100}%` }}
            />
          </div>
          <strong>{counts[index]}</strong>
        </div>
      ))}
    </section>
  );
}

export default function SellerDashboard({
  products,
  totalProductCount,
  history,
  onAddProduct,
  onViewProducts,
  onViewHistory,
  onViewCircularChoices,
  loading = false,
  errorMessage = "",
  onRetry,
}) {
  const evaluatedProductCount = new Set(history.map((entry) => entry.productId)).size;
  const reuseCount = getCount(history, (entry) => entry.usage === "Reuse");
  const exportCount = getCount(history, (entry) => entry.usage === "Export");
  const recycleCount = getCount(history, (entry) => entry.usage === "Recycle");

  if (loading || errorMessage) {
    return (
      <main className="seller-dashboard">
        <header className="dashboard-heading">
          <span className="eyebrow">DASHBOARD</span>
          <h1>Welcome back</h1>
          <p>Your products and evaluations at a glance.</p>
        </header>
        {loading ? (
          <StatusPanel
            variant="loading"
            title="Loading dashboard..."
            message="Fetching your dashboard data."
          />
        ) : (
          <StatusPanel
            variant="error"
            title="Dashboard unavailable"
            message={errorMessage}
            actionLabel="Try again"
            onAction={onRetry}
          />
        )}
      </main>
    );
  }

  return (
    <main className="seller-dashboard">
      <header className="dashboard-heading">
        <span className="eyebrow">DASHBOARD</span>
        <h1>Welcome back</h1>
        <p>Your products and evaluations at a glance.</p>
      </header>

      {products.length === 0 && (
        <section className="dashboard-empty-state">
          <h2>No products yet</h2>
          <p>Add your first product to start evaluating.</p>
          <button type="button" onClick={onAddProduct}>Add Product</button>
        </section>
      )}

      <section className="dashboard-metrics" aria-label="Product statistics">
        <article className="dashboard-metric">
          <span>Total products</span>
          <strong>{totalProductCount ?? products.length}</strong>
        </article>
        <article className="dashboard-metric">
          <span>Products evaluated</span>
          <strong>{evaluatedProductCount}</strong>
        </article>
        <article className="dashboard-metric">
          <span>Reuse predictions</span>
          <strong>{reuseCount}</strong>
        </article>
        <article className="dashboard-metric">
          <span>Export predictions</span>
          <strong>{exportCount}</strong>
        </article>
        <article className="dashboard-metric">
          <span>Recycle predictions</span>
          <strong>{recycleCount}</strong>
        </article>
      </section>

      <section className="dashboard-charts">
        <Distribution
          title="Products by predicted usage"
          options={usageOptions}
          getValue={(entry) => entry.usage}
          items={history}
          primaryOption="Reuse"
        />
        <Distribution
          title="Products by predicted price category"
          options={priceOptions}
          getValue={(entry) => entry.priceCategory}
          items={history}
          primaryOption="50–100"
        />
      </section>

      <section className="dashboard-recent">
        <article className="dashboard-panel">
          <h2>Recent products</h2>
          {products.slice(0, 3).map((product) => (
            <p key={product.id}>{product.name}</p>
          ))}
          {products.length === 0 && <p>No products yet.</p>}
        </article>
        <article className="dashboard-panel">
          <h2>Recent evaluations</h2>
          {history.slice(0, 3).map((entry) => (
            <p key={entry.id}>
              {entry.name} · {entry.usage !== "—" ? entry.usage : entry.priceCategory}
            </p>
          ))}
          {history.length === 0 && <p>No evaluations yet.</p>}
        </article>
      </section>

      <div className="dashboard-actions">
        <button type="button" className="dashboard-primary" onClick={onAddProduct}>
          Quick Add Product
        </button>
        <button type="button" onClick={onViewProducts}>
          View Products
        </button>
        <button type="button" onClick={onViewHistory}>
          View Prediction History
        </button>
        <button type="button" onClick={onViewCircularChoices}>
          Explore Circular Choices
        </button>
      </div>

      <p className="dashboard-note">
        Product totals use the API count. Prediction breakdowns use the evaluations currently loaded from the paginated history.
      </p>
    </main>
  );
}
