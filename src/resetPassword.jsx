import { useState } from "react";
import "./forgotPassword.css";
import { resetPassword } from "./api/authApi";
import { getApiErrorMessage } from "./api/apiError";
import { isDevelopmentAuthMockEnabled } from "./api/devAuthMock";
import PasswordVisibilityToggle from "./passwordVisibilityToggle";

function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("The reset link is missing its token. Request a new reset link.");
      return;
    }
    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, password, confirmPassword });
      setSuccess(
        isDevelopmentAuthMockEnabled()
          ? "mock"
          : "success"
      );
      setPassword("");
      setConfirmPassword("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-page">
      <header className="forgot-navbar">
        <a href="/" className="forgot-logo site-brand">
          <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
          ReValuate
        </a>
        <nav>
          <a href="/">Home</a>
          <a href="/marketplace">Products</a>
          <a href="/#how-it-works">How It Works</a>
          <a href="/#sustainability">Sustainability</a>
        </nav>
        <div className="forgot-nav-actions">
          <a href="/login">Login</a>
          <a href="/signup">Sign Up</a>
        </div>
      </header>

      <main className="forgot-main">
        <section className="forgot-card">
          <div className="forgot-icon"><span>↗</span></div>
          <span className="forgot-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Create a new password</h1>
          <p className="forgot-description">
            Choose a new password for your ReValuate account.
          </p>

          {success ? (
            <div className="forgot-success" role="status">
              {success === "mock"
                ? "Development mock complete. No backend password was changed."
                : "Your password was reset. You can now sign in."}
              <a className="reset-login-link" href="/login">Go to Login</a>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="forgot-field">
                <label htmlFor="reset-password">New Password</label>
                <div className="reset-password-input-wrap">
                  <input
                    id="reset-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                  <PasswordVisibilityToggle
                    visible={showPassword}
                    onToggle={() => setShowPassword((visible) => !visible)}
                    targetId="reset-password"
                  />
                </div>
              </div>

              <div className="forgot-field">
                <label htmlFor="reset-confirm-password">Confirm Password</label>
                <div className="reset-password-input-wrap">
                  <input
                    id="reset-confirm-password"
                    type={showConfirmation ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                  />
                  <PasswordVisibilityToggle
                    visible={showConfirmation}
                    onToggle={() => setShowConfirmation((visible) => !visible)}
                    targetId="reset-confirm-password"
                  />
                </div>
              </div>

              {error && <p className="forgot-error" role="alert">{error}</p>}
              <button className="forgot-submit" type="submit" disabled={loading || !token}>
                {loading ? "Updating..." : "Update Password"}
              </button>
              {!token && (
                <p className="forgot-error" role="alert">
                  This link has no reset token. Request a new one.
                </p>
              )}
            </form>
          )}

          <a href="/forgot-password" className="forgot-back">
            <span>←</span> Request another reset link
          </a>
        </section>
      </main>

      <footer className="forgot-footer">
        <div className="forgot-footer-content">
          <div>
            <a href="/" className="forgot-footer-logo site-brand">
              <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
              ReValuate
            </a>
            <p>Good clothes deserve another chapter.</p>
          </div>
          <div className="forgot-footer-links">
            <a href="/marketplace">Products</a>
            <a href="/#how-it-works">Evaluate</a>
            <a href="/#sustainability">Sustainability</a>
            <a href="/profile">Profile</a>
          </div>
        </div>
        <small>© 2026 ReValuate · Egypt · Privacy · Terms</small>
      </footer>
    </div>
  );
}

export default ResetPassword;
