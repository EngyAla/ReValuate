import { useMemo, useState } from "react";
import "./predictionHistory.css";
import StatusPanel from "./statusPanel";

const priceCategories = ["All", "Less than 50", "50–100", "100–150"];
const usageOptions = ["All", "Reuse", "Export", "Recycle"];

export default function PredictionHistory({
  history,
  onViewDetails,
  loading = false,
  errorMessage = "",
  onRetry,
}) {
  const [search, setSearch] = useState("");
  const [priceCategory, setPriceCategory] = useState("All");
  const [usage, setUsage] = useState("All");

  const filteredHistory = useMemo(() => {
    const query = search.trim().toLowerCase();

    return history.filter((entry) => {
      const matchesSearch = !query || entry.name.toLowerCase().includes(query);
      const matchesPrice =
        priceCategory === "All" || entry.priceCategory === priceCategory;
      const matchesUsage = usage === "All" || entry.usage === usage;

      return matchesSearch && matchesPrice && matchesUsage;
    });
  }, [history, priceCategory, search, usage]);

  if (loading || errorMessage) {
    return (
      <main className="prediction-history-page">
        <header className="prediction-history-heading">
          <span className="eyebrow">EVALUATIONS</span>
          <h1>Prediction history</h1>
          <p>Review earlier price and usage evaluations.</p>
        </header>
        {loading ? (
          <StatusPanel
            variant="loading"
            title="Loading prediction history..."
            message="Fetching your saved evaluations."
          />
        ) : (
          <StatusPanel
            variant="error"
            title="Network error"
            message={errorMessage}
            actionLabel="Try again"
            onAction={onRetry}
          />
        )}
      </main>
    );
  }

  return (
    <main className="prediction-history-page">
      <header className="prediction-history-heading">
        <span className="eyebrow">EVALUATIONS</span>
        <h1>Prediction history</h1>
        <p>Review earlier price and usage evaluations.</p>
      </header>

      <section className="prediction-history-filters" aria-label="Filter evaluations">
        <label className="history-search">
          <span>Search</span>
          <input
            type="search"
            placeholder="Enter search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <label>
          <span>Price category</span>
          <select
            value={priceCategory}
            onChange={(event) => setPriceCategory(event.target.value)}
          >
            {priceCategories.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>

        <label>
          <span>Usage</span>
          <select value={usage} onChange={(event) => setUsage(event.target.value)}>
            {usageOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
      </section>

      <section className="prediction-history-list" aria-label="Past evaluations">
        {history.length === 0 ? (
          <div className="prediction-history-empty">
            <h2>No prediction history</h2>
            <p>Evaluate a product to see it here.</p>
          </div>
        ) : filteredHistory.map((entry) => (
          <article className="prediction-history-row" key={entry.id}>
            {entry.image ? (
              <img src={entry.image} alt="" />
            ) : (
              <div className="history-image-placeholder" aria-hidden="true" />
            )}

            <div className="history-product">
              <h2>{entry.name}</h2>
              <p>{entry.evaluatedAt}</p>
            </div>

            <span className="history-price-tag">
              {entry.priceCategory === "—" ? "Price not run" : `Price ${entry.priceCategory}`}
            </span>
            <span className="history-usage-tag">
              {entry.usage === "—" ? "Usage not run" : entry.usage}
            </span>
            <button type="button" onClick={() => onViewDetails(entry)}>
              View Details
            </button>
          </article>
        ))}
        {history.length > 0 && filteredHistory.length === 0 && (
          <p className="prediction-history-empty">No evaluations match these filters.</p>
        )}
      </section>

      <p className="prediction-history-note">
        Search and filters apply to the evaluations currently loaded from the API.
      </p>
    </main>
  );
}
