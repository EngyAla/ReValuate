import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./products.css";

import ProductDetails from "./productDetails";
import Evaluation from "./evaluation";
import EvaluationLoading from "./evaluationLoading";
import PriceResult from "./priceResult";
import UsageResult from "./usageResult";
import CombinedSummary from "./combinedSummary";
import AddProduct from "./addProduct";
import EditProduct from "./editProduct";
import MyProducts from "./myProducts";
import PredictionHistory from "./predictionHistory";
import SellerDashboard from "./sellerDashboard";
import CircularChoices from "./circularChoices";
import RepairGuidance from "./repairGuidance";
import AnalyticsOverview from "./analyticsOverview";
import ProfileOverview from "./profileOverview";
import SavedProducts from "./savedProducts";
import "./appNotice.css";
import StatusPanel from "./statusPanel";
import {
  getProducts,
  getMyProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getCatalogOptions,
} from "./api/productsApi";
import {
  getEvaluations,
  predictPrice,
  predictUsage,
  predictBoth,
  saveEvaluation,
  getEvaluation,
} from "./api/evaluationApi";
import {
  getProfile,
  updateProfile,
  uploadProfileImage,
  removeProfileImage,
} from "./api/profileApi";
import { logout } from "./api/authApi";
import { getApiErrorMessage } from "./api/apiError";
import {
  buildProductPayload,
  normalizeCatalogOption,
  normalizeEvaluation,
  normalizeProduct,
  normalizeProfile,
} from "./api/mappers";
import {
  readSavedProducts,
  toggleSavedProduct as toggleSavedProductList,
  writeSavedProducts,
} from "./savedProductsStore";

// Sample Products
const products = [
  {
    id: 1,
    name: "Vintage denim jacket",
    price: 650,
    size: "M",
    condition: "Good condition",
    category: "Ladies",
  },
  {
    id: 2,
    name: "Everyday linen shirt",
    price: 420,
    size: "L",
    condition: "Excellent condition",
    category: "Men",
  },
  {
    id: 3,
    name: "Sage linen midi dress",
    price: 780,
    size: "S",
    condition: "Excellent condition",
    category: "Ladies",
  },
  {
    id: 4,
    name: "Straight-leg denim",
    price: 550,
    size: "M",
    condition: "Good condition",
    category: "Ladies",
  },
  {
    id: 5,
    name: "Leather crossbody bag",
    price: 690,
    size: "One size",
    condition: "Good condition",
    category: "Unisex",
  },
  {
    id: 6,
    name: "Retro everyday sneakers",
    price: 580,
    size: "EU 40",
    condition: "Good condition",
    category: "Unisex",
  },
  {
    id: 7,
    name: "Beige embroidered baseball cap",
    price: 350,
    size: "One size",
    condition: "Good condition",
    category: "Unisex",
  },
  {
    id: 8,
    name: "Embroidered everyday outfit",
    price: 720,
    size: "M",
    condition: "Excellent condition",
    category: "Ladies",
  },
  {
    id: 9,
    name: "Khaki hooded winter parka",
    price: 950,
    size: "L",
    condition: "Good condition",
    category: "Men",
  },
  {
    id: 10,
    name: "Black leather biker jacket",
    price: 1150,
    size: "M",
    condition: "Good condition",
    category: "Men",
  },
  {
    id: 11,
    name: "Retro low-top sneakers",
    price: 780,
    size: "EU 40",
    condition: "Excellent condition",
    category: "Unisex",
  },
  {
    id: 12,
    name: "Y2K shoulder bag",
    price: 520,
    size: "One size",
    condition: "Good condition",
    category: "Ladies",
  },
  {
    id: 13,
    name: "Oversized cotton trench coat",
    price: 1300,
    size: "M",
    condition: "Excellent condition",
    category: "Ladies",
  },
  {
    id: 14,
    name: "Lightweight men's bomber jacket",
    price: 950,
    size: "L",
    condition: "Good condition",
    category: "Men",
  },
  {
    id: 15,
    name: "V-neck bear motif sweater",
    price: 800,
    size: "L",
    condition: "Good condition",
    category: "Men",
  },
];

const initialPredictionHistory = [
  {
    id: "demo-1",
    productId: 1,
    name: products[0].name,
    priceCategory: "50–100",
    usage: "Reuse",
    evaluatedAt: "Evaluated on a demo date",
    product: products[0],
  },
  {
    id: "demo-2",
    productId: 2,
    name: products[1].name,
    priceCategory: "Less than 50",
    usage: "Recycle",
    evaluatedAt: "Evaluated on a demo date",
    product: products[1],
  },
  {
    id: "demo-3",
    productId: 3,
    name: products[2].name,
    priceCategory: "100–150",
    usage: "Export",
    evaluatedAt: "Evaluated on a demo date",
    product: products[2],
  },
  {
    id: "demo-4",
    productId: 4,
    name: products[3].name,
    priceCategory: "50–100",
    usage: "Reuse",
    evaluatedAt: "Evaluated on a demo date",
    product: products[3],
  },
];

const categories = [
  "All pieces",
  "Ladies",
  "Men",
  "Unisex",
  "Jackets",
  "Dresses",
  "Jeans",
];

const getProductsPerPage = () => (window.innerWidth > 950 ? 6 : 4);
const DEMO_MODE =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_DATA === "true";

function mergeProducts(current, incoming) {
  const productsById = new Map(current.map((product) => [product.id, product]));
  incoming.forEach((product) => productsById.set(product.id, product));
  return Array.from(productsById.values());
}

// Navbar
function ProductsNavbar({
  activePage,
  onDashboard,
  onProducts,
  onAddProduct,
  onMyProducts,
  onPredictionHistory,
  onAnalytics,
  onProfile,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
}) {
  return (
    <header className="products-navbar">
      <a href="/" className="products-logo site-brand">
        <img className="site-brand-icon" src="/revaluate-logo.png" alt="" />
        ReValuate
      </a>

      <nav aria-label="Main navigation">
        <div className="nav-history-controls" role="group" aria-label="Page navigation">
          <button
            type="button"
            aria-label="Go back"
            title="Go back"
            disabled={!canGoBack}
            onClick={onGoBack}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Go forward"
            title="Go forward"
            disabled={!canGoForward}
            onClick={onGoForward}
          >
            →
          </button>
        </div>

        <button
          type="button"
          className={`nav-page-button${activePage === "dashboard" ? " active" : ""}`}
          onClick={onDashboard}
        >
          Dashboard
        </button>
        <button
          type="button"
          className={`nav-page-button${activePage === "marketplace" ? " active" : ""}`}
          onClick={onProducts}
        >
          Products
        </button>

        <button
          type="button"
          className={`nav-add-product${activePage === "addProduct" ? " active" : ""}`}
          onClick={onAddProduct}
        >
          Add Product
        </button>

        <button
          type="button"
          className={`nav-page-button${activePage === "myProducts" ? " active" : ""}`}
          onClick={onMyProducts}
        >
          My Products
        </button>
        <button
          type="button"
          className={`nav-page-button${activePage === "history" ? " active" : ""}`}
          onClick={onPredictionHistory}
        >
          Prediction History
        </button>
        <button
          type="button"
          className={`nav-page-button${activePage === "analytics" ? " active" : ""}`}
          onClick={onAnalytics}
        >
          Analytics
        </button>
        <button
          type="button"
          className={`nav-page-button${activePage === "profile" ? " active" : ""}`}
          onClick={onProfile}
        >
          Profile
        </button>
      </nav>
    </header>
  );
}

// Filters Sidebar
function FiltersSidebar({
  type,
  condition,
  options,
  onTypeChange,
  onConditionChange,
}) {
  const typeOptions = (
    options?.type?.length
      ? options.type
      : ["Jacket", "Shirt", "T-shirt", "Dress", "Jeans", "Trousers", "Skirt", "Shoes", "Bag", "Other"]
  ).map(normalizeCatalogOption);
  const conditionOptions = (
    options?.condition?.length
      ? options.condition
      : ["1", "2", "3", "4", "5"]
  ).map(normalizeCatalogOption);

  return (
    <aside className="filters-sidebar">
      <div className="filter-group">
        <label htmlFor="marketplace-type-filter">Type</label>
        <select
          id="marketplace-type-filter"
          value={type}
          onChange={(event) => onTypeChange(event.target.value)}
        >
          <option value="">All types</option>
          {typeOptions.map((item) => (
            <option value={item.value} key={item.value}>{item.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="marketplace-condition-filter">Condition</label>
        <select
          id="marketplace-condition-filter"
          value={condition}
          onChange={(event) => onConditionChange(event.target.value)}
        >
          <option value="">All conditions</option>
          {conditionOptions.map((item) => (
            <option value={item.value} key={item.value}>{item.label}</option>
          ))}
        </select>
      </div>
    </aside>
  );
}

// Product Card
function ProductCard({ product, onSelect, isFavorite, onToggleFavorite }) {
  const sellerName =
    product.sellerName ||
    (typeof product.seller === "string" ? product.seller : "");
  const sellerCity =
    product.seller && typeof product.seller === "object"
      ? product.seller.city
      : "";

  return (
    <article
      className="product-card"
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="product-image">
        {product.image && <img src={product.image} alt={product.name} />}

        <button
          className={`favorite-button ${isFavorite ? "favorited" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(product);
          }}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={isFavorite}
          type="button"
        >
          {isFavorite ? "♥" : "♡"}
        </button>
      </div>

      <div className="product-info">
        <h3>{product.name}</h3>
        {product.price != null && <strong>EGP {product.price}</strong>}

        <p>
          {product.size} · {product.condition}
        </p>

        {(sellerName || sellerCity) && (
          <small>{[sellerName, sellerCity].filter(Boolean).join(" · ")}</small>
        )}
      </div>
    </article>
  );
}

// Products Page
export default function Products({ initialPage = "dashboard" }) {
  const [storedFavorites] = useState(readSavedProducts);

  // Products State
  const [productList, setProductList] = useState(() => DEMO_MODE ? products : []);
  const [marketplaceProducts, setMarketplaceProducts] = useState(() => DEMO_MODE ? products : []);
  const [myProducts, setMyProducts] = useState(() => DEMO_MODE ? products : []);
  const [marketplaceMeta, setMarketplaceMeta] = useState(null);
  const [myProductsMeta, setMyProductsMeta] = useState(null);
  const [marketplaceLoading, setMarketplaceLoading] = useState(
    !DEMO_MODE && initialPage === "marketplace"
  );
  const [marketplaceError, setMarketplaceError] = useState("");
  const [myProductsLoading, setMyProductsLoading] = useState(false);
  const [myProductsError, setMyProductsError] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(
    !DEMO_MODE && ["dashboard", "analytics"].includes(initialPage)
  );
  const [dashboardError, setDashboardError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(
    !DEMO_MODE && initialPage === "history"
  );
  const [historyError, setHistoryError] = useState("");
  const [profileLoading, setProfileLoading] = useState(
    !DEMO_MODE && initialPage === "profile"
  );
  const [profileError, setProfileError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  // Navigation States
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showMyProducts, setShowMyProducts] = useState(false);
  const [activePage, setActivePage] = useState(initialPage);
  const [editingProduct, setEditingProduct] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [returnToMyProducts, setReturnToMyProducts] = useState(false);
  const [predictionHistory, setPredictionHistory] = useState(
    () => DEMO_MODE ? initialPredictionHistory : []
  );
  const [savedProducts, setSavedProducts] = useState(storedFavorites.products);
  const [profile, setProfile] = useState({
    fullName: "",
    email: "",
    city: "",
    profileImageUrl: "",
  });
  const [appNotice, setAppNotice] = useState(storedFavorites.errorMessage);
  const [catalogOptions, setCatalogOptions] = useState(null);

  // Evaluation States
  const [showEvaluation, setShowEvaluation] = useState(false);
  const [evaluationView, setEvaluationView] = useState("choose");
  const [pendingEvaluationView, setPendingEvaluationView] = useState("both");
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [evaluationError, setEvaluationError] = useState("");
  const [savingEvaluation, setSavingEvaluation] = useState(false);

  // Filter States
  const [activeCategory, setActiveCategory] = useState("All pieces");
  const [activeType, setActiveType] = useState("");
  const [activeCondition, setActiveCondition] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [mySearch, setMySearch] = useState("");
  const [mySort, setMySort] = useState("");
  const [myPage, setMyPage] = useState(1);
  const [productsPerPage, setProductsPerPage] = useState(getProductsPerPage);
  const productsPerPageRef = useRef(productsPerPage);
  const [backHistory, setBackHistory] = useState([]);
  const [forwardHistory, setForwardHistory] = useState([]);
  const navigationSnapshotRef = useRef(null);
  const savedProductIds = savedProducts.map((product) => product.id);

  const currentPageKey = showAddProduct
    ? "addProduct"
    : editingProduct
      ? "editProduct"
      : showMyProducts
        ? "myProducts"
        : selectedProduct
          ? showEvaluation
            ? `evaluation:${evaluationView}`
            : "productDetails"
          : activePage;
  const currentNavigationSnapshot = useMemo(
    () => ({
      pageKey: currentPageKey,
      activePage,
      showAddProduct,
      showMyProducts,
      editingProduct,
      selectedProduct,
      returnToMyProducts,
      showEvaluation,
      evaluationView,
      pendingEvaluationView,
      activeCategory,
      activeType,
      activeCondition,
      search,
      sort,
      page,
      mySearch,
      mySort,
      myPage,
    }),
    [
      currentPageKey,
      activePage,
      showAddProduct,
      showMyProducts,
      editingProduct,
      selectedProduct,
      returnToMyProducts,
      showEvaluation,
      evaluationView,
      pendingEvaluationView,
      activeCategory,
      activeType,
      activeCondition,
      search,
      sort,
      page,
      mySearch,
      mySort,
      myPage,
    ]
  );
  useLayoutEffect(() => {
    navigationSnapshotRef.current = currentNavigationSnapshot;
  }, [currentNavigationSnapshot]);

  const restoreNavigation = (snapshot) => {
    setActivePage(snapshot.activePage);
    setShowAddProduct(snapshot.showAddProduct);
    setShowMyProducts(snapshot.showMyProducts);
    setEditingProduct(
      snapshot.editingProduct
        ? productList.find((product) => product.id === snapshot.editingProduct.id) ||
            snapshot.editingProduct
        : null
    );
    setSelectedProduct(
      snapshot.selectedProduct
        ? productList.find((product) => product.id === snapshot.selectedProduct.id) ||
            snapshot.selectedProduct
        : null
    );
    setReturnToMyProducts(snapshot.returnToMyProducts);
    setShowEvaluation(snapshot.showEvaluation);
    setEvaluationView(snapshot.evaluationView);
    setPendingEvaluationView(snapshot.pendingEvaluationView);
    setActiveCategory(snapshot.activeCategory);
    setActiveType(snapshot.activeType || "");
    setActiveCondition(snapshot.activeCondition || "");
    setSearch(snapshot.search);
    setSort(snapshot.sort);
    setPage(snapshot.page);
    setMySearch(snapshot.mySearch || "");
    setMySort(snapshot.mySort || "");
    setMyPage(snapshot.myPage || 1);
  };

  const navigateTo = (destination, transition) => {
    const current = navigationSnapshotRef.current;

    if (current && current.pageKey !== destination) {
      setBackHistory((previous) => [...previous, current].slice(-50));
      setForwardHistory([]);
    }

    transition();
  };

  const goBack = () => {
    if (backHistory.length === 0) {
      return;
    }

    const previous = backHistory[backHistory.length - 1];
    const current = navigationSnapshotRef.current;
    setForwardHistory((forward) => [...forward, current]);
    setBackHistory((history) => history.slice(0, -1));
    restoreNavigation(previous);
  };

  const goForward = () => {
    if (forwardHistory.length === 0) {
      return;
    }

    const next = forwardHistory[forwardHistory.length - 1];
    const current = navigationSnapshotRef.current;
    setBackHistory((history) => [...history, current]);
    setForwardHistory((forward) => forward.slice(0, -1));
    restoreNavigation(next);
  };

  const persistSavedProducts = (nextProducts) => {
    setSavedProducts(nextProducts);
    try {
      writeSavedProducts(nextProducts);
      return true;
    } catch {
      setAppNotice("Favorites changed, but this browser could not save them locally.");
      return false;
    }
  };

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let active = true;

    getCatalogOptions()
      .then((options) => {
        if (active) setCatalogOptions(options);
      })
      .catch((requestError) => {
        if (active) setAppNotice(getApiErrorMessage(requestError));
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (
      DEMO_MODE ||
      activePage !== "marketplace" ||
      showMyProducts ||
      showAddProduct ||
      editingProduct ||
      selectedProduct
    ) {
      return undefined;
    }

    let active = true;
    const timeoutId = window.setTimeout(async () => {
      setMarketplaceLoading(true);
      setMarketplaceError("");

      const filters = {
        page,
        pageSize: productsPerPage,
      };
      if (search.trim()) filters.q = search.trim();
      if (activeCategory === "Ladies" || activeCategory === "Men" || activeCategory === "Unisex") {
        filters.category = activeCategory;
      } else if (activeCategory === "Jackets") {
        filters.type = "Jacket";
      } else if (activeCategory === "Dresses") {
        filters.type = "Dress";
      } else if (activeCategory === "Jeans") {
        filters.type = "Jeans";
      }
      if (activeType) filters.type = activeType;
      if (activeCondition) filters.condition = activeCondition;
      if (sort) filters.sort = sort;

      try {
        const response = await getProducts(filters);
        if (!active) return;
        const items = response.items.map(normalizeProduct);
        setMarketplaceProducts(items);
        setProductList((previous) => mergeProducts(previous, items));
        setMarketplaceMeta(response.meta);
      } catch (requestError) {
        if (active) setMarketplaceError(getApiErrorMessage(requestError));
      } finally {
        if (active) setMarketplaceLoading(false);
      }
    }, search ? 300 : 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [
    activeCategory,
    activeCondition,
    activePage,
    activeType,
    editingProduct,
    page,
    productsPerPage,
    reloadToken,
    search,
    selectedProduct,
    showAddProduct,
    showMyProducts,
    sort,
  ]);

  useEffect(() => {
    if (DEMO_MODE || !showMyProducts) return undefined;
    let active = true;

    const timeoutId = window.setTimeout(async () => {
      setMyProductsLoading(true);
      setMyProductsError("");
      const filters = { page: myPage, pageSize: 6 };
      if (mySearch.trim()) filters.q = mySearch.trim();
      if (mySort) filters.sort = mySort;

      try {
        const response = await getMyProducts(filters);
        if (!active) return;
        const items = response.items.map(normalizeProduct);
        setMyProducts(items);
        setProductList((previous) => mergeProducts(previous, items));
        setMyProductsMeta(response.meta);
      } catch (requestError) {
        if (active) setMyProductsError(getApiErrorMessage(requestError));
      } finally {
        if (active) setMyProductsLoading(false);
      }
    }, mySearch ? 300 : 0);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [myPage, mySearch, mySort, reloadToken, showMyProducts]);

  useEffect(() => {
    if (DEMO_MODE || !["dashboard", "analytics"].includes(activePage) || showMyProducts) {
      return undefined;
    }
    let active = true;
    Promise.allSettled([
      getMyProducts({ page: 1, pageSize: 6 }),
      getEvaluations({ page: 1, pageSize: 10 }),
    ]).then((results) => {
      if (!active) return;
      const failures = [];

      if (results[0].status === "fulfilled") {
        const items = results[0].value.items.map(normalizeProduct);
        setMyProducts(items);
        setProductList((previous) => mergeProducts(previous, items));
        setMyProductsMeta(results[0].value.meta);
      } else {
        failures.push(getApiErrorMessage(results[0].reason));
      }

      if (results[1].status === "fulfilled") {
        setPredictionHistory(results[1].value.items.map(normalizeEvaluation));
      } else {
        failures.push(getApiErrorMessage(results[1].reason));
      }

      if (failures.length) setDashboardError([...new Set(failures)].join(" "));
    }).finally(() => {
      if (active) setDashboardLoading(false);
    });

    return () => {
      active = false;
    };
  }, [activePage, reloadToken, showMyProducts]);

  useEffect(() => {
    if (DEMO_MODE || activePage !== "history" || showMyProducts) return undefined;
    let active = true;
    getEvaluations({ page: 1, pageSize: 10 })
      .then((response) => {
        if (active) setPredictionHistory(response.items.map(normalizeEvaluation));
      })
      .catch((requestError) => {
        if (active) setHistoryError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activePage, reloadToken, showMyProducts]);

  useEffect(() => {
    if (DEMO_MODE || activePage !== "profile") return undefined;
    let active = true;
    getProfile()
      .then((response) => {
        if (active) setProfile(normalizeProfile(response));
      })
      .catch((requestError) => {
        if (active) setProfileError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activePage, reloadToken]);

  useEffect(() => {
    if (!appNotice) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setAppNotice(""), 3500);
    return () => window.clearTimeout(timeoutId);
  }, [appNotice]);

  useEffect(() => {
    const handleResize = () => {
      const nextPageSize = getProductsPerPage();
      if (productsPerPageRef.current !== nextPageSize) {
        productsPerPageRef.current = nextPageSize;
        if (!DEMO_MODE && activePage === "marketplace") {
          setMarketplaceLoading(true);
          setMarketplaceError("");
        }
        setProductsPerPage(nextPageSize);
        setPage(1);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activePage]);

  const startEvaluation = async (view) => {
    setPendingEvaluationView(view);
    setEvaluationView("loading");
    setEvaluationError("");
    setEvaluationResult(null);

    if (!selectedProduct?.id) {
      setEvaluationError("A saved product is required before it can be evaluated.");
      setEvaluationView("error");
      return;
    }

    try {
      const result =
        view === "price"
          ? await predictPrice(selectedProduct.id)
          : view === "usage"
            ? await predictUsage(selectedProduct.id)
            : await predictBoth(selectedProduct.id);
      setEvaluationResult(result);
      setEvaluationView(view);
    } catch (requestError) {
      setEvaluationError(getApiErrorMessage(requestError));
      setEvaluationView("error");
    }
  };

  const handleSaveEvaluation = async () => {
    if (!selectedProduct?.id) return;
    setSavingEvaluation(true);
    setEvaluationError("");

    try {
      const saved = await saveEvaluation(selectedProduct.id);
      const normalized = normalizeEvaluation(saved);
      setPredictionHistory((previous) => [
        normalized,
        ...previous.filter((entry) => entry.id !== normalized.id),
      ]);
      setAppNotice("Evaluation saved to your history.");
    } catch (requestError) {
      setEvaluationError(getApiErrorMessage(requestError));
    } finally {
      setSavingEvaluation(false);
    }
  };

  const fetchProductDetails = async (product) => {
    if (!product?.id || DEMO_MODE) {
      setDetailLoading(false);
      return;
    }

    setDetailLoading(true);
    setDetailError("");
    try {
      const fullProduct = normalizeProduct(await getProduct(product.id));
      setSelectedProduct(fullProduct);
      setProductList((previous) => mergeProducts(previous, [fullProduct]));
      setMyProducts((previous) => mergeProducts(previous, [fullProduct]));
    } catch (requestError) {
      setDetailError(getApiErrorMessage(requestError));
    } finally {
      setDetailLoading(false);
    }
  };

  const openProduct = (product, fromMyProducts = false) => {
    navigateTo("productDetails", () => {
      setActivePage("marketplace");
      setShowAddProduct(false);
      setShowMyProducts(false);
      setEditingProduct(null);
      setSelectedProduct(product);
      setShowEvaluation(false);
      setReturnToMyProducts(fromMyProducts);
      setDetailError("");
      setDetailLoading(!DEMO_MODE);
    });
    if (!DEMO_MODE) fetchProductDetails(product);
  };

  const openDashboard = () => navigateTo("dashboard", () => {
    if (!DEMO_MODE) {
      setDashboardLoading(true);
      setDashboardError("");
    }
    setActivePage("dashboard");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openMarketplace = () => navigateTo("marketplace", () => {
    if (!DEMO_MODE) {
      setMarketplaceLoading(true);
      setMarketplaceError("");
    }
    setActivePage("marketplace");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openPredictionHistory = () => navigateTo("history", () => {
    if (!DEMO_MODE) {
      setHistoryLoading(true);
      setHistoryError("");
    }
    setActivePage("history");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openCircularChoices = () => navigateTo("circularChoices", () => {
    setActivePage("circularChoices");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openAnalytics = () => navigateTo("analytics", () => {
    if (!DEMO_MODE) {
      setDashboardLoading(true);
      setDashboardError("");
    }
    setActivePage("analytics");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openProfile = () => navigateTo("profile", () => {
    if (!DEMO_MODE) {
      setProfileLoading(true);
      setProfileError("");
    }
    setActivePage("profile");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openSavedProducts = () => navigateTo("savedProducts", () => {
    setActivePage("savedProducts");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const toggleSavedProduct = (productOrId) => {
    const product =
      typeof productOrId === "object"
        ? productOrId
        : savedProducts.find((item) => item.id === productOrId) ||
          productList.find((item) => item.id === productOrId) ||
          marketplaceProducts.find((item) => item.id === productOrId);
    const productId = product?.id ?? productOrId;

    const nextProducts = product
      ? toggleSavedProductList(savedProducts, product)
      : savedProducts.filter((item) => item.id !== productId);
    persistSavedProducts(nextProducts);
  };

  const openMyProducts = () => navigateTo("myProducts", () => {
    if (!DEMO_MODE) {
      setMyProductsLoading(true);
      setMyProductsError("");
    }
    setShowMyProducts(true);
    setActivePage("marketplace");
    setShowAddProduct(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setReturnToMyProducts(false);
    setShowEvaluation(false);
    setEvaluationView("choose");
  });

  const openRepairGuidance = () => navigateTo("repairDetails", () => {
    setActivePage("repairDetails");
    setShowAddProduct(false);
    setShowMyProducts(false);
    setEditingProduct(null);
    setSelectedProduct(null);
    setShowEvaluation(false);
    setReturnToMyProducts(false);
  });

  const openHistoryProduct = async (entry) => {
    if (DEMO_MODE) {
      const product =
        productList.find((item) => item.id === entry.productId) ||
        myProducts.find((item) => item.id === entry.productId) ||
        entry.product;
      if (product) openProduct(product);
      return;
    }

    try {
      const detail = await getEvaluation(entry.id);
      const product = normalizeProduct({
        ...detail.product,
        attributes: detail.attributeSnapshot || detail.product?.attributes,
      });
      navigateTo("evaluation:both", () => {
        setActivePage("marketplace");
        setShowAddProduct(false);
        setShowMyProducts(false);
        setEditingProduct(null);
        setSelectedProduct(product);
        setShowEvaluation(true);
        setEvaluationView("both");
        setEvaluationResult({
          attributes: detail.attributeSnapshot,
          price: {
            priceCategory: detail.priceCategory,
            priceCategoryLabel: detail.priceCategoryLabel,
          },
          usage: {
            usageOutcome: detail.usageOutcome,
            usageOutcomeLabel: detail.usageOutcomeLabel,
          },
        });
        setEvaluationError("");
        setReturnToMyProducts(false);
      });
    } catch (requestError) {
      setAppNotice(getApiErrorMessage(requestError));
    }
  };

  // Reset Page
  const resetPage = () => {
    if (!DEMO_MODE) {
      setMarketplaceLoading(true);
      setMarketplaceError("");
    }
    setPage(1);
  };

  const changeMarketplacePage = (nextPage) => {
    if (!DEMO_MODE) {
      setMarketplaceLoading(true);
      setMarketplaceError("");
    }
    setPage(nextPage);
  };

  // Add Product
  const handlePublish = async (newProduct, images = []) => {
    const publishedProduct = DEMO_MODE
      ? newProduct
      : normalizeProduct(
          await createProduct(buildProductPayload(newProduct), images)
        );
    setProductList((previous) => mergeProducts(previous, [publishedProduct]));
    setMyProducts((previous) => [publishedProduct, ...previous]);
    setMarketplaceProducts((previous) => [publishedProduct, ...previous]);

    setSelectedProduct(null);
    setEditingProduct(null);

    setActiveCategory("All pieces");
    setActiveType("");
    setActiveCondition("");
    setSearch("");
    setSort("newest");
    setPage(1);
    return publishedProduct;
  };

  // Edit Product
  const handleEditSave = async (updatedProduct) => {
    const oldAttributes = editingProduct?.attributes || {};
    const newAttributes = updatedProduct.attributes || {};
    const safeChanges = {};
    const unconfirmedChanges = [];

    if (String(oldAttributes.condition ?? "") !== String(newAttributes.condition ?? "")) {
      safeChanges.condition = Number(newAttributes.condition);
    }
    if (String(oldAttributes.stains ?? "") !== String(newAttributes.stains ?? "")) {
      safeChanges.stains = newAttributes.stains;
    }

    const attributeKeys = new Set([
      ...Object.keys(oldAttributes),
      ...Object.keys(newAttributes),
    ]);
    attributeKeys.forEach((key) => {
      if (["condition", "stains"].includes(key)) return;
      if (JSON.stringify(oldAttributes[key]) !== JSON.stringify(newAttributes[key])) {
        unconfirmedChanges.push(key);
      }
    });
    if (editingProduct?.name !== updatedProduct.name) {
      unconfirmedChanges.push("name");
    }

    if (!DEMO_MODE && Object.keys(safeChanges).length === 0) {
      throw new Error(
        "No changed fields have a confirmed PATCH contract. The collection only demonstrates Condition and Stains."
      );
    }

    const savedProduct = DEMO_MODE
      ? normalizeProduct(updatedProduct)
      : normalizeProduct(await updateProduct(updatedProduct.id, safeChanges));
    setProductList((previous) => mergeProducts(
      previous.filter((item) => item.id !== savedProduct.id),
      [savedProduct]
    ));
    setMyProducts((previous) => mergeProducts(
      previous.filter((item) => item.id !== savedProduct.id),
      [savedProduct]
    ));

    setSelectedProduct(savedProduct);
    setEditingProduct(null);
    setShowEvaluation(false);
    setEvaluationView("choose");
    setEvaluationResult(null);
    setAppNotice(
      unconfirmedChanges.length
        ? `Confirmed fields saved. These changes were not sent pending backend confirmation: ${unconfirmedChanges.join(", ")}.`
        : "Your confirmed product changes were saved."
    );
  };

  const handleDeleteProduct = async (productId) => {
    if (!DEMO_MODE) {
      try {
        await deleteProduct(productId);
      } catch (requestError) {
        const message = getApiErrorMessage(requestError);
        setAppNotice(message);
        throw new Error(message);
      }
    }

    setProductList((previous) =>
      previous.filter((product) => product.id !== productId)
    );
    setMarketplaceProducts((previous) =>
      previous.filter((product) => product.id !== productId)
    );
    setMyProducts((previous) =>
      previous.filter((product) => product.id !== productId)
    );
    const favoritesSaved = persistSavedProducts(
      savedProducts.filter((product) => product.id !== productId)
    );
    setAppNotice(
      !favoritesSaved
        ? "The product was deleted, but saved favorites could not be updated."
        : DEMO_MODE
          ? "The product was removed from the demo lists only."
          : "The product was deleted."
    );
  };

  // Clear Filters
  const clearFilters = () => {
    if (!DEMO_MODE) {
      setMarketplaceLoading(true);
      setMarketplaceError("");
    }
    setSearch("");
    setActiveCategory("All pieces");
    setActiveType("");
    setActiveCondition("");
    setSort("newest");
    setPage(1);
  };

  const saveProfile = async (changes) => {
    if (DEMO_MODE) {
      setProfile((previous) => ({ ...previous, ...changes }));
      return;
    }
    try {
      const saved = normalizeProfile(await updateProfile(changes));
      setProfile(saved);
    } catch (requestError) {
      throw new Error(getApiErrorMessage(requestError));
    }
  };

  const saveProfileImage = async (file) => {
    try {
      const response = await uploadProfileImage(file);
      if (!response?.profileImageUrl) {
        throw new Error("The upload response did not contain a profile image URL.");
      }
      setProfile((previous) => ({
        ...previous,
        profileImageUrl: response.profileImageUrl,
      }));
    } catch (requestError) {
      throw new Error(getApiErrorMessage(requestError));
    }
  };

  const deleteProfileImage = async () => {
    try {
      await removeProfileImage();
      setProfile((previous) => ({ ...previous, profileImageUrl: "" }));
    } catch (requestError) {
      throw new Error(getApiErrorMessage(requestError));
    }
  };

  const signOut = async () => {
    let remoteSignOutFailed = false;
    try {
      await logout();
    } catch {
      remoteSignOutFailed = true;
    }
    window.location.assign(
      remoteSignOutFailed ? "/login?session=logout-local" : "/login"
    );
  };

  const retryCurrentData = () => {
    if (showMyProducts) {
      setMyProductsLoading(true);
      setMyProductsError("");
    } else if (activePage === "marketplace") {
      setMarketplaceLoading(true);
      setMarketplaceError("");
    } else if (activePage === "history") {
      setHistoryLoading(true);
      setHistoryError("");
    } else if (activePage === "profile") {
      setProfileLoading(true);
      setProfileError("");
    } else {
      setDashboardLoading(true);
      setDashboardError("");
    }
    setReloadToken((previous) => previous + 1);
  };

  const changeMySearch = (value) => {
    setMyProductsLoading(!DEMO_MODE);
    setMyProductsError("");
    setMySearch(value);
    setMyPage(1);
  };

  const changeMySort = (value) => {
    setMyProductsLoading(!DEMO_MODE);
    setMyProductsError("");
    setMySort(value);
    setMyPage(1);
  };

  const changeMyPage = (nextPage) => {
    setMyProductsLoading(!DEMO_MODE);
    setMyProductsError("");
    setMyPage(nextPage);
  };
  const myProductsTotalPages = myProductsMeta?.totalPages ?? 1;
  const marketplaceTotalPages =
    marketplaceMeta?.totalPages ??
    (DEMO_MODE ? Math.max(1, Math.ceil(marketplaceProducts.length / productsPerPage)) : 1);

  return (
    <div className="products-page">

      <ProductsNavbar
        activePage={
          showAddProduct
            ? "addProduct"
            : showMyProducts
              ? "myProducts"
              : activePage
        }
        canGoBack={backHistory.length > 0}
        canGoForward={forwardHistory.length > 0}
        onGoBack={goBack}
        onGoForward={goForward}
        onDashboard={openDashboard}
        onProducts={openMarketplace}
        onAddProduct={() => navigateTo("addProduct", () => {
          setShowAddProduct(true);
          setActivePage("marketplace");
          setShowMyProducts(false);
          setEditingProduct(null);
          setSelectedProduct(null);
        })}
        onMyProducts={openMyProducts}
        onPredictionHistory={openPredictionHistory}
        onAnalytics={openAnalytics}
        onProfile={openProfile}
      />

      {appNotice && (
        <div className="app-notice" role="status">
          <span>{appNotice}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setAppNotice("")}
          >
            ×
          </button>
        </div>
      )}

      <main
        className={`products-container${showAddProduct ? " products-container-add" : ""}`}
      >

        {/* ADD PRODUCT */}
        {showAddProduct ? (
          <AddProduct
            catalogOptions={catalogOptions}
            onPublish={handlePublish}
            onDone={() => {
              if (backHistory.length > 0) {
                goBack();
              } else {
                setShowAddProduct(false);
              }
            }}
            onViewDashboard={openDashboard}
            onViewProducts={openMarketplace}
            onViewProduct={(product) => navigateTo("productDetails", () => {
              setShowAddProduct(false);
              setShowMyProducts(false);
              setActivePage("marketplace");
              setEditingProduct(null);
              setSelectedProduct(product);
              setShowEvaluation(false);
              setReturnToMyProducts(false);
            })}
          />
        ) : editingProduct ? (

          /* EDIT PRODUCT */
          <EditProduct
            key={editingProduct.id}
            product={editingProduct}
            catalogOptions={catalogOptions}
            onCancel={() => {
              if (backHistory.length > 0) {
                goBack();
              } else {
                setEditingProduct(null);
              }
            }}
            onSave={handleEditSave}
          />

        ) : showMyProducts ? (
          <MyProducts
            products={myProducts}
            search={mySearch}
            sort={mySort}
            page={myPage}
            totalPages={myProductsTotalPages}
            onSearchChange={changeMySearch}
            onSortChange={changeMySort}
            onPageChange={changeMyPage}
            loading={myProductsLoading}
            errorMessage={myProductsError}
            onRetry={retryCurrentData}
            onView={(product) => openProduct(product, true)}
            onEdit={(product) => navigateTo("editProduct", () => {
              setEditingProduct(product);
              setSelectedProduct(null);
            })}
            onEvaluate={(product) => navigateTo("evaluation:choose", () => {
              setShowMyProducts(false);
              setReturnToMyProducts(true);
              setSelectedProduct(product);
              setShowEvaluation(true);
              setEvaluationView("choose");
            })}
            onDelete={handleDeleteProduct}
            onAddProduct={() => navigateTo("addProduct", () => {
              setShowAddProduct(true);
              setActivePage("marketplace");
            })}
          />

        ) : selectedProduct ? (

          /* PRODUCT DETAILS AND EVALUATION */
          !showEvaluation ? (
            detailLoading ? (
              <StatusPanel
                variant="loading"
                title="Loading product details..."
                message="Fetching the latest product information."
              />
            ) : detailError ? (
              <StatusPanel
                variant="error"
                title="Product details unavailable"
                message={detailError}
                actionLabel="Try again"
                onAction={() => fetchProductDetails(selectedProduct)}
              />
            ) : (
              <ProductDetails
                key={selectedProduct.id}
                product={selectedProduct}
                onBack={() => {
                  setSelectedProduct(null);
                  setShowEvaluation(false);
                  setShowMyProducts(returnToMyProducts);
                  if (!returnToMyProducts && !DEMO_MODE) {
                    setMarketplaceLoading(true);
                    setMarketplaceError("");
                  }
                  setReturnToMyProducts(false);
                }}
                onEdit={
                  returnToMyProducts
                    ? () =>
                        navigateTo("editProduct", () =>
                          setEditingProduct(selectedProduct)
                        )
                    : undefined
                }
                onEvaluate={() => navigateTo("evaluation:choose", () => {
                  setShowEvaluation(true);
                  setEvaluationView("choose");
                })}
              />
            )
          ) : evaluationView === "price" ? (
            <PriceResult
              product={selectedProduct}
              result={evaluationResult?.price || evaluationResult}
              onBack={() => setEvaluationView("choose")}
              onEvaluateUsage={() => startEvaluation("usage")}
              onCombinedSummary={() => startEvaluation("both")}
            />
          ) : evaluationView === "usage" ? (
            <UsageResult
              product={selectedProduct}
              result={evaluationResult?.usage || evaluationResult}
              onBack={() => setEvaluationView("choose")}
              onEvaluatePrice={() => startEvaluation("price")}
              onCombinedSummary={() => startEvaluation("both")}
            />
          ) : evaluationView === "both" ? (
            <CombinedSummary
              product={selectedProduct}
              result={evaluationResult}
              saving={savingEvaluation}
              errorMessage={evaluationError}
              onBack={() => setEvaluationView("choose")}
              onEdit={() => {
                setShowEvaluation(false);
                setEvaluationView("choose");
              }}
              onSave={handleSaveEvaluation}
            />
          ) : evaluationView === "loading" ? (
            <EvaluationLoading product={selectedProduct} />
          ) : evaluationView === "error" ? (
            <section className="evaluation-error-page">
              <StatusPanel
                variant="error"
                title="Prediction service unavailable"
                message={evaluationError || "The prediction request could not be completed."}
                actionLabel="Try again"
                onAction={() => startEvaluation(pendingEvaluationView)}
              />
            </section>
          ) : (
            <Evaluation
              product={selectedProduct}
              onBack={() => {
                setShowEvaluation(false);
                setEvaluationView("choose");
              }}
              onEvaluatePrice={() => startEvaluation("price")}
              onEvaluateUsage={() => startEvaluation("usage")}
              onEvaluateBoth={() => startEvaluation("both")}
            />
          )

        ) : activePage === "dashboard" ? (
          <SellerDashboard
            products={myProducts}
            totalProductCount={myProductsMeta?.total}
            history={predictionHistory}
            loading={dashboardLoading}
            errorMessage={dashboardError}
            onRetry={retryCurrentData}
            onAddProduct={() => {
              navigateTo("addProduct", () => {
                setShowAddProduct(true);
                setActivePage("marketplace");
              });
            }}
            onViewProducts={openMarketplace}
            onViewHistory={openPredictionHistory}
            onViewCircularChoices={openCircularChoices}
          />

        ) : activePage === "history" ? (
          <PredictionHistory
            history={predictionHistory}
            loading={historyLoading}
            errorMessage={historyError}
            onRetry={retryCurrentData}
            onViewDetails={openHistoryProduct}
          />

        ) : activePage === "circularChoices" ? (
          <CircularChoices
            onAddProduct={() => navigateTo("addProduct", () => {
              setShowAddProduct(true);
              setActivePage("marketplace");
            })}
            onExploreRepair={openRepairGuidance}
          />

        ) : activePage === "repairDetails" ? (
          <RepairGuidance onBack={openCircularChoices} />

        ) : activePage === "analytics" ? (
          <AnalyticsOverview
            history={predictionHistory}
            loading={dashboardLoading}
            errorMessage={dashboardError}
            onRetry={retryCurrentData}
          />

        ) : activePage === "profile" ? (
          <ProfileOverview
            profile={profile}
            loading={profileLoading}
            errorMessage={profileError}
            onRetry={retryCurrentData}
            onSaveProfile={saveProfile}
            onUploadImage={saveProfileImage}
            onRemoveImage={deleteProfileImage}
            onLogout={signOut}
            onOpenHistory={openPredictionHistory}
            onOpenProducts={openMyProducts}
            onOpenSavedProducts={openSavedProducts}
          />

        ) : activePage === "savedProducts" ? (
          <SavedProducts
            products={savedProducts}
            onRemove={toggleSavedProduct}
          />

        ) : (

          /* PRODUCTS MARKETPLACE */
          <>
            <section className="products-heading">
              <span className="eyebrow">
                THE PRE-LOVED EDIT
              </span>

              <h1>Good finds. New beginnings.</h1>

              <p>
                Thoughtfully chosen pieces. Clearly described.
                Ready to be yours.
              </p>
            </section>

            {/* Search */}
            <section className="products-search">
              <input
                type="search"
                placeholder="Search for denim, linen, your next favourite..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  resetPage();
                }}
              />

              <button onClick={resetPage}>
                Search
              </button>
            </section>

            {/* Category Tabs */}
            <div className="category-tabs">
              {categories.map((category) => (
                <button
                  key={category}
                  className={
                    activeCategory === category ? "selected" : ""
                  }
                  onClick={() => {
                    setActiveCategory(category);
                    setActiveType("");
                    resetPage();
                  }}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Products Layout */}
            <section className="products-layout">

              <FiltersSidebar
                type={activeType}
                condition={activeCondition}
                options={catalogOptions}
                onTypeChange={(value) => {
                  setActiveType(value);
                  resetPage();
                }}
                onConditionChange={(value) => {
                  setActiveCondition(value);
                  resetPage();
                }}
              />

              <div className="products-results">

                <div className="products-toolbar">
                  <span>
                    {marketplaceMeta?.total ?? marketplaceProducts.length} products
                  </span>

                  <label>
                    Sort by:

                    <select
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value);
                        resetPage();
                      }}
                    >
                      <option value="newest">Newest</option>
                      <option value="">Recommended</option>
                    </select>
                  </label>
                </div>

                {/* Products Grid */}
                {marketplaceLoading ? (
                  <StatusPanel
                    variant="loading"
                    title="Loading products..."
                    message="Searching the marketplace."
                  />
                ) : marketplaceError ? (
                  <StatusPanel
                    variant="error"
                    title="Marketplace unavailable"
                    message={marketplaceError}
                    actionLabel="Try again"
                    onAction={retryCurrentData}
                  />
                ) : marketplaceProducts.length > 0 ? (
                  <div className="products-grid">
                    {marketplaceProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isFavorite={savedProductIds.includes(product.id)}
                        onToggleFavorite={toggleSavedProduct}
                        onSelect={() => openProduct(product)}
                      />
                    ))}
                  </div>
                ) : (
                  <section className="empty-search">
                    <h2>
                      Search: "{search || activeCategory}"
                    </h2>

                    <div className="empty-search-message">
                      <h3>Nothing here just yet.</h3>

                      <p>
                        Discover a piece worth giving a new chapter.
                      </p>
                    </div>

                    <p className="empty-search-description">
                      No matching pieces this time. Try a broader
                      phrase or clear your filters.
                    </p>

                    <button
                      className="clear-filters-button"
                      onClick={clearFilters}
                    >
                      Clear filters & browse
                    </button>
                  </section>
                )}

                {/* Pagination */}
                {marketplaceTotalPages > 1 && !marketplaceLoading && !marketplaceError && (
                  <div className="products-pagination">

                    <button
                      className="pagination-arrow"
                      disabled={page === 1}
                      onClick={() =>
                        changeMarketplacePage(Math.max(1, page - 1))
                      }
                    >
                      ←
                    </button>

                    {Array.from(
                      { length: marketplaceTotalPages },
                      (_, index) => index + 1
                    ).map((number) => (
                      <button
                        key={number}
                        className={
                          page === number ? "current-page" : ""
                        }
                        onClick={() => changeMarketplacePage(number)}
                        aria-current={
                          page === number ? "page" : undefined
                        }
                      >
                        {number}
                      </button>
                    ))}

                    <button
                      className="pagination-arrow"
                      disabled={page === marketplaceTotalPages}
                      onClick={() =>
                        changeMarketplacePage(Math.min(marketplaceTotalPages, page + 1))
                      }
                    >
                      →
                    </button>

                  </div>
                )}

              </div>
            </section>
          </>
        )}

      </main>

      {/* Footer */}
      <footer className="products-footer">

        <div className="footer-brand">
          <h2>ReValuate</h2>
          <p>Good clothes deserve another chapter.</p>
        </div>

        <div className="footer-links">
          <a href="/marketplace">Products</a>
          <a href="/marketplace">Evaluate</a>
          <a href="/circular-choices">Sustainability</a>
          <a href="/profile">Profile</a>
          <a href="#">Instagram</a>
          <a href="#">Contact & help</a>
        </div>

        <small>
          © 2026 ReValuate · Egypt · Privacy · Terms ·
          Illustrative prototype
        </small>

      </footer>

    </div>
  );
}
