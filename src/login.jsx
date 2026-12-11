
import { useState } from 'react'
import './login.css'
import { login } from './api/authApi'
import { getApiErrorMessage } from './api/apiError'
import { isDevelopmentAuthMockEnabled } from './api/devAuthMock'
import PasswordVisibilityToggle from './passwordVisibilityToggle'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [loading, setLoading] = useState(false)
  const sessionState = new URLSearchParams(window.location.search).get('session')
  const [error, setError] = useState(
    sessionState === 'expired'
      ? 'Your session expired. Please sign in again.'
      : sessionState === 'logout-local'
        ? 'You were signed out on this device, but the server could not confirm revocation of the refresh session.'
        : ''
  )

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      await login({ email, password, rememberMe })
      window.history.pushState({}, '', '/dashboard')
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <header className="login-navbar">
        <a href="/" className="login-logo site-brand">
          <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
          ReValuate
        </a>

        <nav className="login-nav-links">
          <a href="/">Home</a>
          <a href="/#marketplace">Products</a>
          <a href="/#how-it-works">How It Works</a>
          <a href="/#sustainability">Sustainability</a>
        </nav>

        <div className="login-nav-actions">
          <a href="/login">Login</a>
          <a href="/signup">Sign Up</a>
        </div>
      </header>

      <main className="login-main">
        <section className="login-promo">
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1000&q=85"
            alt="People enjoying fashion"
          />

          <h1>
            Good style.<br />
            A fresh perspective.
          </h1>

          <p>Give Your Clothes a New Life.</p>
        </section>

        <section className="login-form-section">
          <div className="login-form-wrapper">
            <h2>Welcome back.</h2>

            <p className="login-description">
              Your next chapter starts here. Browse, sell and keep good clothes going.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="login-field">
                <label htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  placeholder="nour@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setError('')
                  }}
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="login-password">Password</label>
                <div className="password-input-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setError('')
                    }}
                    required
                  />
                  <PasswordVisibilityToggle
                    visible={showPassword}
                    onToggle={() => setShowPassword((visible) => !visible)}
                    targetId="login-password"
                  />
                </div>
              </div>

              <label className="remember-option">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>

              {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}</p>}

              <button type="submit" className="login-submit" disabled={loading}>
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>

            <a href="/forgot-password" className="login-secondary">
              Forgot password?
            </a>

            <a href="/signup" className="login-secondary signup-link">
              New here? Sign up
            </a>

            <p className="login-demo-note">
              {isDevelopmentAuthMockEnabled()
                ? 'Development mock is active. Login does not contact the backend.'
                : 'Credentials are sent only when the configured API uses HTTPS.'}
            </p>
          </div>
        </section>
      </main>

      <footer className="login-footer">
        <a href="/" className="login-footer-brand site-brand">
          <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
          ReValuate
        </a>

        <p>Good clothes deserve another chapter.</p>

        <div className="login-footer-links">
          <a href="/#marketplace">Products</a>
          <a href="/#how-it-works">Evaluate</a>
          <a href="/#sustainability">Sustainability</a>
          <a href="/profile">Profile</a>
          <a href="#instagram">Instagram</a>
          <a href="#contact">Contact & help</a>
        </div>

        <small>
          © 2026 ReValuate · Egypt · Privacy · Terms · Illustrative prototype
        </small>
      </footer>
    </div>
  )
}

export default Login
