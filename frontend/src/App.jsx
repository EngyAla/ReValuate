
import { useEffect, useState } from 'react'
import './App.css'
import Login from './login'
import SignUp from './signup'
import ForgotPassword from './forgotPassword'
import ResetPassword from './resetPassword'
import Products from './products'
import { getProducts } from './api/productsApi'
import { getAccessToken } from './api/tokenStore'
import { getApiErrorMessage } from './api/apiError'
import { normalizeProduct } from './api/mappers'
import { isDevelopmentAuthMockEnabled } from './api/devAuthMock'
import {
  readSavedProducts,
  toggleSavedProduct,
  writeSavedProducts,
} from './savedProductsStore'

const categories = [
  { name: 'Denim & jackets', image: 'photo-1543076447-215ad9ba6923' },
  { name: 'Shirts & essentials', image: 'photo-1598033129183-c4f50c736f10' },
  { name: 'Dresses', image: 'photo-1496747611176-843222e1e57c' },
  { name: 'Bags & accessories', image: 'photo-1584917865442-de89df76afd3' },
]

const circularSolutions = [
  {
    name: 'Repair',
    description: 'Small fixes. Longer stories.',
    image: 'https://i.pinimg.com/736x/50/59/32/50593238ab2c8daabd30e11474f347d1.jpg',
  },
  {
    name: 'Donate',
    description: 'Pass on something meaningful.',
    image: 'photo-1523381210434-271e8be1f52b',
  },
  {
    name: 'Recycle',
    description: 'Make room for new possibilities.',
    image: 'photo-1489987707025-afc232f7ea0f',
  },
]

function Navbar() {
  return (
    <header className="navbar">
      <a href="/" className="brand site-brand">
        <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
        <span>ReValuate</span>
      </a>

      <nav className="nav-links">
        <a href="/">Home</a>
        <a href="/#marketplace">Products</a>
        <a href="/#how-it-works">How It Works</a>
        <a href="/#sustainability">Sustainability</a>
      </nav>

      <div className="nav-actions">
        <a href="/login" className="login-link">Log in</a>
        <a href="/signup" className="login-link">Sign Up</a>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-content">
        <span className="eyebrow">PRE-LOVED. REIMAGINED.</span>

        <h1>Give Your<br />Clothes<br /><span>a New Life.</span></h1>

        <p className="hero-description">
          Discover pieces with a past. Find value in what you own. Make your
          next fashion choice a little more thoughtful.
        </p>

        <div className="hero-actions">
          <a href="/signup" className="btn btn-dark">
            Evaluate Your Clothes
          </a>
          <a href="#marketplace" className="btn btn-outline">
            Explore Marketplace
          </a>
        </div>

        <div className="hero-points">
          <span>Honest condition details</span>
          <span>Fair, considered prices</span>
        </div>
      </div>

      <div className="hero-visual">
        <div className="hero-image-main">
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1000&q=85"
            alt="People discovering pre-loved fashion"
          />
        </div>
      </div>
    </section>
  )
}

function PromiseStrip() {
  const promises = [
    'One wardrobe. More possibilities.',
    'Buy thoughtfully',
    'Sell confidently',
    'Keep clothes in use',
  ]

  return (
    <section className="promise-strip" aria-label="The ReValuate promise">
      {promises.map(promise => <span key={promise}>{promise}</span>)}
    </section>
  )
}

function ProductCard({ product, isFavorite, onToggleFavorite }) {
  const sellerName =
    product.sellerName ||
    (typeof product.seller === 'string' ? product.seller : '')
  const sellerCity =
    product.seller && typeof product.seller === 'object'
      ? product.seller.city
      : ''
  return (
    <article className="product-card">
      <div className="product-image">
        {product.image && (
          <img src={product.image} alt={product.name} loading="lazy" />
        )}
        <button
          className={`wishlist-btn${isFavorite ? ' is-favorite' : ''}`}
          type="button"
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(product)}
        >
          {isFavorite ? '♥' : '♡'}
        </button>
      </div>

      <div className="product-info">
        <h3>{product.name}</h3>
        {product.price != null && <strong>EGP {product.price}</strong>}
        <p>{[product.size, product.condition].filter(Boolean).join(' · ')}</p>
        {(sellerName || sellerCity) && (
          <small>{[sellerName, sellerCity].filter(Boolean).join(' · ')}</small>
        )}
      </div>
    </article>
  )
}

function Marketplace({
  savedProducts,
  onToggleFavorite,
  favoritesError,
}) {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(Boolean(getAccessToken()))
  const [error, setError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!getAccessToken()) return undefined
    let active = true
    const timeoutId = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const response = await getProducts({ page: 1, pageSize: 4 })
        if (active) setListings(response.items.map(normalizeProduct))
      } catch (requestError) {
        if (active) setError(getApiErrorMessage(requestError))
      } finally {
        if (active) setLoading(false)
      }
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timeoutId)
    }
  }, [reloadToken])

  return (
    <section className="marketplace section-padding" id="marketplace">
      <div className="marketplace-heading">
        <h2>A second life. A first choice.</h2>
        <p>Well-made pieces, ready for their next chapter.</p>
      </div>

      <div className="product-grid">
        {loading && <p role="status">Loading current listings...</p>}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setReloadToken(value => value + 1)}>
              Try again
            </button>
          </div>
        )}
        {!loading && !error && listings.length === 0 && (
          <p role="status">
            {getAccessToken()
              ? 'No listings are available yet.'
              : 'Sign in to browse current listings.'}
          </p>
        )}
        {listings.map(product => (
          <ProductCard
            key={product.id}
            product={product}
            isFavorite={savedProducts.some(item => item.id === product.id)}
            onToggleFavorite={onToggleFavorite}
          />
        ))}
      </div>
      {favoritesError && <p role="alert">{favoritesError}</p>}

      <a href="/marketplace" className="btn btn-outline shop-all-button">
        Shop all pre-loved
      </a>
    </section>
  )
}

function Categories() {
  return (
    <section className="categories section-padding" id="categories">
      <h2>Find your kind of everyday.</h2>

      <div className="category-grid">
        {categories.map(category => (
          <a
            href="/marketplace"
            className="category-card"
            key={category.name}
          >
            <img
              src={`https://images.unsplash.com/${category.image}?auto=format&fit=crop&w=900&q=85`}
              alt=""
              loading="lazy"
            />
            <span>{category.name}</span>
          </a>
        ))}
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    {
      number: '01',
      title: 'Show us your piece',
      description: 'Upload clear photos and add a few details.',
    },
    {
      number: '02',
      title: 'Understand its value',
      description: 'Review an illustrative condition and price estimate.',
    },
    {
      number: '03',
      title: 'Choose its next chapter',
      description: 'Resell it, repair it, donate it or recycle responsibly.',
    },
  ]

  return (
    <section className="how-section section-padding" id="how-it-works">
      <h2>Less effort. More possibility.</h2>

      <div className="steps-grid">
        {steps.map(step => (
          <article className="step-card" key={step.number}>
            <span className="step-number">{step.number}</span>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function Evaluation() {
  return (
    <section className="evaluation section-padding" id="evaluation">
      <div className="evaluation-content">
        <span className="eyebrow">MEET YOUR WARDROBE'S SECOND OPINION</span>
        <h2>Potential,<br />seen differently.</h2>

        <p>
          Two separate models give you a clearer picture: a price category
          and a recommended usage.
        </p>

        <a href="/marketplace" className="btn btn-light">
          Try an evaluation
        </a>

        <small className="demo-note">Preview · illustrative results only</small>
      </div>

      <aside className="evaluation-card">
        <span>YOUR PIECE, REVALUATED</span>
        <h3>Vintage denim jacket</h3>
        <h4>Recommended usage: Reuse</h4>
        <p>Predicted price category</p>
        <strong>50–100</strong>
        <small>Price and usage are predicted by two separate models.</small>
      </aside>
    </section>
  )
}

function CircularSolutions() {
  return (
    <section className="sustainability section-padding" id="sustainability">
      <h2>There's more than one way forward.</h2>

      <div className="solution-grid">
        {circularSolutions.map(solution => (
          <article className="solution-card" key={solution.name}>
            <img
              src={solution.image.startsWith('http')
                ? solution.image
                : `https://images.unsplash.com/${solution.image}?auto=format&fit=crop&w=1000&q=85`}
              alt={`${solution.name} clothing`}
              loading="lazy"
            />
            <div className="solution-card-content">
              <h3>{solution.name}</h3>
              <p>{solution.description}</p>
              <a href="/circular-choices" className="btn btn-outline">
                Explore {solution.name.toLowerCase()}
              </a>
            </div>
          </article>
        ))}
      </div>

      <a href="/circular-choices" className="btn btn-outline all-solutions-button">
        All circular solutions
      </a>
    </section>
  )
}

function Impact() {
  const benefits = [
    {
      title: 'Buy with clarity',
      description: 'Photos, measurements and visible defects, upfront.',
    },
    {
      title: 'Sell with confidence',
      description: 'A guided listing flow and a price you control.',
    },
    {
      title: 'Keep good clothes going',
      description: 'Repair, reuse and pass on pieces with purpose.',
    },
  ]

  return (
    <section className="impact section-padding" id="impact">
      <h2>Better for your wardrobe.<br />Considered for the world.</h2>
      <div className="impact-grid">
        {benefits.map(benefit => (
          <article key={benefit.title}>
            <h3>{benefit.title}</h3>
            <p>{benefit.description}</p>
          </article>
        ))}
      </div>
      <p className="impact-note">
        Our impact starts with keeping clothes in use—not unverified numbers.
        Your profile brings your buying and selling journey together.
      </p>
    </section>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <a href="/" className="footer-logo site-brand">
        <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
        ReValuate
      </a>
      <p>Good clothes deserve another chapter.</p>

      <nav className="footer-links" aria-label="Footer">
        <a href="/marketplace">Products</a>
        <a href="/marketplace">Evaluate</a>
        <a href="#sustainability">Sustainability</a>
        <a href="/login">Profile</a>
        <span>Instagram</span>
        <span>Contact &amp; help</span>
      </nav>

      <div className="footer-bottom">
        <span>© 2026 ReValuate · Egypt · Privacy · Terms · Illustrative prototype</span>
      </div>
    </footer>
  )
}

function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [initialFavorites] = useState(readSavedProducts)
  const [savedProducts, setSavedProducts] = useState(initialFavorites.products)
  const [favoritesError, setFavoritesError] = useState(initialFavorites.errorMessage)
  const protectedPaths = ['/dashboard', '/products', '/marketplace', '/profile']
  const requiresAuthentication =
    protectedPaths.includes(path) &&
    !getAccessToken() &&
    !isDevelopmentAuthMockEnabled()

  useEffect(() => {
    const updatePath = () => setPath(window.location.pathname)
    window.addEventListener('popstate', updatePath)
    return () => window.removeEventListener('popstate', updatePath)
  }, [])

  useEffect(() => {
    if (!requiresAuthentication) return
    window.history.replaceState(
      {},
      '',
      `/login?returnTo=${encodeURIComponent(path)}`
    )
  }, [path, requiresAuthentication])

  const handleToggleFavorite = (product) => {
    const nextProducts = toggleSavedProduct(savedProducts, product)
    setSavedProducts(nextProducts)
    try {
      writeSavedProducts(nextProducts)
      setFavoritesError('')
    } catch (error) {
      setFavoritesError(
        error.message || 'Favorites changed, but this browser could not save them locally.'
      )
    }
  }

  if (requiresAuthentication) {
    return <Login />
  }

  if (path === '/login') {
    return <Login />
  }

  if (path === '/signup') {
    return <SignUp />
  }

  if (path === '/forgot-password') {
    return <ForgotPassword />
  }

  if (path === '/reset-password') {
    return <ResetPassword />
  }

  if (path === "/products" || path === "/dashboard") {
    return <Products initialPage="dashboard" />;
  }
  if (path === "/marketplace") {
    return <Products initialPage="marketplace" />;
  }
  if (path === "/circular-choices") {
    return <Products initialPage="circularChoices" />;
  }
  if (path === "/circular-choices/repair") {
    return <Products initialPage="repairDetails" />;
  }
  if (path === "/profile") {
    return <Products initialPage="profile" />;
  }
  if (path === "/saved-products") {
    return <Products initialPage="savedProducts" />;
  }
  return (
    <>
      <Navbar />

      <main>
        <Hero />
        <PromiseStrip />
        <Marketplace
          savedProducts={savedProducts}
          onToggleFavorite={handleToggleFavorite}
          favoritesError={favoritesError}
        />
        <Categories />
        <HowItWorks />
        <Evaluation />
        <CircularSolutions />
        <Impact />
      </main>

      <Footer />
    </>
  )
}

export default App
