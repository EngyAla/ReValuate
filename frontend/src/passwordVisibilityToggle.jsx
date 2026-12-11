import "./passwordVisibilityToggle.css";

export default function PasswordVisibilityToggle({ visible, onToggle, targetId }) {
  return (
    <button
      className="password-visibility-toggle"
      type="button"
      aria-controls={targetId}
      aria-label={visible ? "Hide password" : "Show password"}
      aria-pressed={visible}
      onClick={onToggle}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        {visible && <path d="m4 4 16 16" />}
      </svg>
    </button>
  );
}
