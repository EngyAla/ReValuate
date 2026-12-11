import { useState } from "react";
import "./myProducts.css";
import StatusPanel from "./statusPanel";

export default function MyProducts({
  products,
  onView,
  onEdit,
  onEvaluate,
  onDelete,
  onAddProduct,
  search = "",
  sort = "",
  page = 1,
  totalPages = 1,
  onSearchChange,
  onSortChange,
  onPageChange,
  loading = false,
  errorMessage = "",
  onRetry,
}) {
  const [productToDelete, setProductToDelete] = useState(null);
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  const confirmDelete = async () => {
    if (!productToDelete || deletingProductId !== null) return;

    setDeleteError("");
    setDeletingProductId(productToDelete.id);
    try {
      await onDelete(productToDelete.id);
      setProductToDelete(null);
    } catch (requestError) {
      setDeleteError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete this product. Please try again."
      );
    } finally {
      setDeletingProductId(null);
    }
  };

  return (
    <section className="my-products-page">
      <header className="my-products-heading">
        <div>
          <span className="eyebrow">MY PRODUCTS</span>
          <h1>My products</h1>
          <p>View, edit, evaluate or delete your items.</p>
        </div>
      </header>

      <section className="my-products-toolbar" aria-label="Search and sort products">
        <label>
          <span>Search my products</span>
          <input
            type="search"
            value={search}
            placeholder="Search by product name"
            onChange={(event) => onSearchChange?.(event.target.value)}
          />
        </label>
        <label>
          <span>Sort by</span>
          <select
            value={sort}
            onChange={(event) => onSortChange?.(event.target.value)}
          >
            <option value="">Newest (default)</option>
            <option value="newest">Newest</option>
          </select>
        </label>
      </section>

      {loading ? (
        <StatusPanel
          variant="loading"
          title="Loading your products..."
          message="Fetching your product listings."
        />
      ) : errorMessage ? (
        <StatusPanel
          variant="error"
          title="Products unavailable"
          message={errorMessage}
          actionLabel="Try again"
          onAction={onRetry}
        />
      ) : products.length > 0 ? (
        <>
          <div className="my-products-grid">
            {products.map((product) => (
              <article className="my-product-card" key={product.id}>
                <div className="my-product-image">
                  {product.image ? (
                    <img src={product.image} alt={product.name} />
                  ) : (
                    <span>No image</span>
                  )}
                </div>

                <div className="my-product-info">
                  <h2>{product.name}</h2>
                  <p>
                    {product.brand || "Brand"} · {product.type || "Product"} ·{" "}
                    {product.condition || "Condition"}
                  </p>

                  <div className="my-product-actions">
                    <button type="button" onClick={() => onView(product)}>
                      View
                    </button>
                    <button type="button" onClick={() => onEdit(product)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="my-product-evaluate"
                      onClick={() => onEvaluate(product)}
                    >
                      Evaluate
                    </button>
                    <button
                      type="button"
                      className="my-product-delete"
                      onClick={() => {
                        setDeleteError("");
                        setProductToDelete(product);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <nav className="my-products-pagination" aria-label="My products pages">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange?.(page - 1)}
              >
                Previous
              </button>
              <span>Page {page} of {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange?.(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="my-products-empty">
          <h2>No products yet</h2>
          <p>{search ? "No products match your search." : "Add your first product to start evaluating."}</p>
          <button type="button" onClick={onAddProduct}>
            Add Product
          </button>
        </div>
      )}

      {productToDelete && (
        <div
          className="delete-confirmation-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              deletingProductId === null
            ) {
              setProductToDelete(null);
            }
          }}
        >
          <section
            className="delete-confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-confirmation-title"
            onKeyDown={(event) => {
              if (event.key === "Escape" && deletingProductId === null) {
                setProductToDelete(null);
              }
            }}
          >
            <h2 id="delete-confirmation-title">Remove this item?</h2>
            <p>You can find more pre-loved pieces in the marketplace.</p>
            {deleteError && (
              <p className="delete-confirmation-error" role="alert">
                {deleteError}
              </p>
            )}

            <div className="delete-confirmation-actions">
              <button
                type="button"
                className="delete-confirmation-cancel"
                autoFocus
                disabled={deletingProductId !== null}
                onClick={() => setProductToDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="delete-confirmation-remove"
                disabled={deletingProductId !== null}
                onClick={confirmDelete}
              >
                {deletingProductId !== null ? "Removing..." : "Remove"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}