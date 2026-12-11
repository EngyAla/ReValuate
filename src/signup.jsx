
import { useState } from 'react'
import './signup.css'
import { register } from './api/authApi'
import { getApiErrorMessage } from './api/apiError'
import { isDevelopmentAuthMockEnabled } from './api/devAuthMock'
import PasswordVisibilityToggle from './passwordVisibilityToggle'

function SignUp() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [registrationComplete, setRegistrationComplete] = useState(false)
  const [registrationDestination, setRegistrationDestination] = useState('/login')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    })
    setError('')
    setSuccess('')
    setRegistrationComplete(false)
    setRegistrationDestination('/login')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const registration = await register(form)
      const hasSession = Boolean(
        registration.accessToken && registration.refreshToken
      )
      const mockMode = registration.mode === 'development-mock'
      setRegistrationDestination(
        mockMode || hasSession ? '/dashboard' : '/login'
      )
      setSuccess(
        mockMode
          ? 'Development mock signup succeeded. No account was created on the backend.'
          : hasSession
            ? 'Your account is ready. Continue to your ReValuate account.'
            : 'Your account was created. Sign in to continue.'
      )
      setRegistrationComplete(true)
      setForm({ fullName: '', email: '', password: '', confirmPassword: '' })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  const continueToAccount = () => {
    window.history.pushState({}, '', registrationDestination)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }

  return (
    <div className="signup-page">
      <header className="signup-navbar">
        <a href="/" className="signup-logo site-brand">
          <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
          ReValuate
        </a>

        <nav>
          <a href="/">Home</a>
          <a href="/#marketplace">Products</a>
          <a href="/#how-it-works">How It Works</a>
          <a href="/#sustainability">Sustainability</a>
        </nav>

        <div className="signup-nav-actions">
          <a href="/login">Login</a>
          <a href="/signup">Sign Up</a>
        </div>
      </header>

      <main className="signup-main">
        <section className="signup-promo">
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1000&q=85"
            alt="Fashion lifestyle"
          />

          <h1>
            Good style.<br />
            A fresh perspective.
          </h1>

          <p>Give Your Clothes a New Life.</p>
        </section>

        <section className="signup-form-section">
          <div className="signup-form-wrapper">
            <span className="signup-eyebrow">JOIN REVALUATE</span>

            <h2>A wardrobe with possibilities.</h2>

            <p className="signup-description">
              Join a more thoughtful way to buy, sell and care for clothes.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="signup-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  placeholder="Nour Ahmed"
                  value={form.fullName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="signup-field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="nour@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="signup-field">
                <label htmlFor="password">Password</label>
                <div className="password-input-wrap">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
                    minLength={8}
                    required
                  />
                  <PasswordVisibilityToggle
                    visible={showPassword}
                    onToggle={() => setShowPassword((visible) => !visible)}
                    targetId="password"
                  />
                </div>
              </div>

              <div className="signup-field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <div className="password-input-wrap">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm your password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    minLength={8}
                    required
                  />
                  <PasswordVisibilityToggle
                    visible={showConfirmPassword}
                    onToggle={() => setShowConfirmPassword((visible) => !visible)}
                    targetId="confirmPassword"
                  />
                </div>
              </div>

              <p className="signup-hint">
                Use 8+ characters with a mix of letters and numbers.
              </p>

              <p className="signup-terms">
                By creating an account, you accept the terms and privacy notice.
              </p>

              {error && <p className="auth-feedback auth-feedback-error" role="alert">{error}</p>}
              {success && <p className="auth-feedback auth-feedback-success" role="status">{success}</p>}

              {registrationComplete ? (
                <button type="button" className="signup-submit" onClick={continueToAccount}>
                  {registrationDestination === '/dashboard'
                    ? 'Continue to account'
                    : 'Go to Login'}
                </button>
              ) : (
                <button type="submit" className="signup-submit" disabled={loading}>
                  {loading ? 'Creating account...' : 'Create account'}
                </button>
              )}
            </form>

            <a href="/login" className="signup-login-link">
              Already a member? Login
            </a>

            <p className="signup-demo-note">
              {isDevelopmentAuthMockEnabled()
                ? 'Development mock is active. Form data is not sent to or saved by the backend.'
                : 'Account details are sent only when the configured API uses HTTPS.'}
            </p>
          </div>
        </section>
      </main>

      <footer className="signup-footer">
        <a href="/" className="signup-footer-logo site-brand">
          <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
          ReValuate
        </a>

        <p>Good clothes deserve another chapter.</p>

        <div className="signup-footer-links">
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

export default SignUp
