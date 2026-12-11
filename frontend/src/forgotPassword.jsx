
import { useState } from "react";
import "./forgotPassword.css";
import { requestPasswordReset } from "./api/authApi";
import { getApiErrorMessage } from "./api/apiError";
import { isDevelopmentAuthMockEnabled } from "./api/devAuthMock";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccess("");
    setError("");

    try {
      await requestPasswordReset(email);
      setSuccess(
        isDevelopmentAuthMockEnabled()
          ? "Development mock complete. No email was sent."
          : "If an account exists for this email, a reset link will be sent."
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-page">

      {/* Navbar */}
      <header className="forgot-navbar">

        <a href="/" className="forgot-logo site-brand">
          <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
          ReValuate
        </a>

        <nav>
          <a href="/">Home</a>
          <a href="/#marketplace">Products</a>
          <a href="/#how-it-works">How It Works</a>
          <a href="/#sustainability">Sustainability</a>
        </nav>

        <div className="forgot-nav-actions">
          <a href="/login">Login</a>
          <a href="/signup">Sign Up</a>
        </div>

      </header>

      {/* Main */}
      <main className="forgot-main">

        <section className="forgot-card">

          <div className="forgot-icon">
            <span>↗</span>
          </div>

          <span className="forgot-eyebrow">
            ACCOUNT RECOVERY
          </span>

          <h1>Reset your password</h1>

          <p className="forgot-description">
            Forgot your password? No worries.
            Enter your email address and we'll help
            you get back into your account.
          </p>

          <form onSubmit={handleSubmit}>

            <div className="forgot-field">

              <label htmlFor="forgot-email">
                Email Address
              </label>

              <input
                id="forgot-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSuccess("");
                  setError("");
                }}
                required
              />

            </div>

            <button
              type="submit"
              className="forgot-submit"
              disabled={loading}
            >
              {loading ? "Sending..." : "Send Reset Link"}
              <span>→</span>
            </button>

            {success && <p className="forgot-success" role="status">{success}</p>}
            {error && <p className="forgot-error" role="alert">{error}</p>}

          </form>

          <a href="/login" className="forgot-back">
            <span>←</span>
            Back to Login
          </a>

        </section>

      </main>

      {/* Footer */}
      <footer className="forgot-footer">

        <div className="forgot-footer-content">

          <div>
            <a href="/" className="forgot-footer-logo site-brand">
              <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
              ReValuate
            </a>

            <p>
              Good clothes deserve another chapter.
            </p>
          </div>

          <div className="forgot-footer-links">
            <a href="/#marketplace">Products</a>
            <a href="/#how-it-works">Evaluate</a>
            <a href="/#sustainability">Sustainability</a>
            <a href="/profile">Profile</a>
            <a href="#instagram">Instagram</a>
            <a href="#contact">Contact & help</a>
          </div>

        </div>

        <small>
          © 2026 ReValuate · Egypt · Privacy · Terms ·
          Illustrative prototype
        </small>

      </footer>

    </div>
  );
}

export default ForgotPassword;
