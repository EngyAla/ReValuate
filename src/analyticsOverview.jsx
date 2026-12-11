import "./analyticsOverview.css";
import StatusPanel from "./statusPanel";

const categories = ["Less than 50", "50–100", "100–150"];
const usages = ["Reuse", "Export", "Recycle"];

function countEntries(history, value, key) {
  return history.filter((entry) => entry[key] === value).length;
}

function AnalyticsBars({ title, options, history, field, primary }) {
  const maximum = Math.max(
    ...options.map((option) => countEntries(history, option, field)),
    1
  );

  return (
    <section className="analytics-panel">
      <h2>{title}</h2>
      {options.map((option) => {
        const count = countEntries(history, option, field);

        return (
          <div className="analytics-bar-row" key={option}>
            <span>{option}</span>
            <div className="analytics-bar-track">
              <div
                className={`analytics-bar-fill${option === primary ? " primary" : ""}`}
                style={{ width: `${(count / maximum) * 100}%` }}
              />
            </div>
            <strong>{count}</strong>
          </div>
        );
      })}
    </section>
  );
}

export default function AnalyticsOverview({
  history,
  loading = false,
  errorMessage = "",
  onRetry,
}) {
  if (loading || errorMessage) {
    return (
      <main className="analytics-overview-page">
        <header className="analytics-overview-heading">
          <span>ANALYTICS</span>
          <h1>Your activity, at a glance.</h1>
          <p>Explore the outcomes of your product evaluations.</p>
        </header>
        {loading ? (
          <StatusPanel
            variant="loading"
            title="Loading analytics..."
            message="Fetching your analytics data."
          />
        ) : (
          <StatusPanel
            variant="error"
            title="Analytics unavailable"
            message={errorMessage}
            actionLabel="Try again"
            onAction={onRetry}
          />
        )}
      </main>
    );
  }

  return (
    <main className="analytics-overview-page">
      <header className="analytics-overview-heading">
        <span>ANALYTICS</span>
        <h1>Your activity, at a glance.</h1>
        <p>Explore the outcomes of your product evaluations.</p>
      </header>

      {history.length === 0 ? (
        <section className="analytics-empty-state" role="status">
          <h2>No analytics data</h2>
          <p>Add and evaluate products to see charts.</p>
        </section>
      ) : (
        <>
          <section className="analytics-overview-metrics">
            <article>
              <span>Total evaluations</span>
              <strong>{history.length}</strong>
            </article>
            <article>
              <span>Products evaluated</span>
              <strong>{new Set(history.map((entry) => entry.productId)).size}</strong>
            </article>
          </section>

          <section className="analytics-overview-charts">
            <AnalyticsBars
              title="Evaluations by usage"
              options={usages}
              history={history}
              field="usage"
              primary="Reuse"
            />
            <AnalyticsBars
              title="Evaluations by price category"
              options={categories}
              history={history}
              field="priceCategory"
              primary="50–100"
            />
          </section>
          <p className="analytics-overview-note">
            Analytics use the evaluations currently returned by the paginated history endpoint.
          </p>
        </>
      )}
    </main>
  );
}
