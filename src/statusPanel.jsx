import "./statusPanel.css";

export default function StatusPanel({
  variant,
  title,
  message,
  actionLabel,
  onAction,
}) {
  const isError = variant === "error";

  return (
    <section
      className={`status-panel status-panel-${variant}`}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
    >
      {variant === "loading" && <span className="status-panel-spinner" aria-hidden="true" />}
      <div>
        <h2>{title}</h2>
        <p>{message}</p>
        {actionLabel && onAction && (
          <button type="button" onClick={onAction}>{actionLabel}</button>
        )}
      </div>
    </section>
  );
}
