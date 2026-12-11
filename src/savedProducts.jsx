import "./savedProducts.css";

export default function SavedProducts({ products, onRemove }) {
  return (
    <main className="saved-products-page">
      <header>
        <span>SAVED PRODUCTS</span>
        <h1>Your saved pieces</h1>
        <p>Keep track of items you may want to revisit.</p>
      </header>

      {products.length === 0 ? (
        <section className="saved-products-empty" role="status">
          <h2>No saved products</h2>
          <p>Saved products will appear here.</p>
        </section>
      ) : (
        <section className="saved-products-grid" aria-label="Saved products">
          {products.map((product) => (
            <article className="saved-product-card" key={product.id}>
              {product.image && <img src={product.image} alt={product.name} />}
              <div>
                <h2>{product.name}</h2>
                <p>
                  {product.price != null ? `EGP ${product.price} · ` : ""}
                  {product.condition}
                </p>
                <button type="button" onClick={() => onRemove(product.id)}>
                  Remove from saved
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
