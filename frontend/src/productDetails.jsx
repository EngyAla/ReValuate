import { useState } from "react";
import "./productDetails.css";

export default function ProductDetails({
  product,
  onBack,
  onEvaluate,
  onEdit,
}) {
  const [mainImage, setMainImage] = useState(product.image);
  const attributes = product.attributes || {};
  const seller =
    product.seller && typeof product.seller === "object"
      ? product.seller
      : null;
  const sellerName =
    product.sellerName ||
    (typeof product.seller === "string"
      ? product.seller
      : seller?.displayName || seller?.fullName || "Seller");
  const details = [
    product.condition,
    attributes.stains ? `Stains: ${attributes.stains}` : "",
    attributes.smell ? `Smell: ${attributes.smell}` : "",
    attributes.pilling ? `Pilling: ${attributes.pilling}` : "",
    attributes.holes ? `Holes: ${attributes.holes}` : "",
  ].filter(Boolean);

  const images = Array.from(
    new Set([
      product.image,
      ...(product.images || []).map((image) => image?.url || image?.imageUrl),
    ])
  ).filter(Boolean);

  const handleEdit = () => {
    if (onEdit) {
      onEdit(product);
    }
  };

  return (
    <div className="product-details">

      <div className="product-breadcrumb">
        <button type="button" onClick={onBack}>Home</button>
        <span>/</span>
        <button type="button" onClick={onBack}>Products</button>
        <span>/</span>
        <span>{product.category}</span>
        <span>/</span>
        <span>{product.name}</span>
      </div>

      <div className="details-layout">

        <div className="details-gallery">
          {mainImage && (
            <img
              className="main-product-image"
              src={mainImage}
              alt={product.name}
            />
          )}

          {images.length > 0 && (
            <div className="thumbnail-list">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={index}
                  className={
                    mainImage === image ? "active-thumbnail" : ""
                  }
                  onClick={() => setMainImage(image)}
                >
                  <img
                    src={image}
                    alt={`View ${index + 1}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="details-content">

          <span className="details-eyebrow">
            THE PRE-LOVED EDIT
          </span>

          <h1>{product.name}</h1>

          {product.price != null && <h2>EGP {product.price}</h2>}

          <p className="product-condition">
            {product.condition}
          </p>

          <p className="product-description">
            {product.description || "No description provided by the seller."}
          </p>

          <div className="product-specifications">
            <div>
              <h4>Brand & Fit</h4>
              <p>{product.brand || attributes.brand || "Brand not provided"}</p>
              <p>Size: {product.size || attributes.size || "Not provided"}</p>
            </div>

            <div>
              <h4>Category</h4>
              <p>{product.category || attributes.category || "Not provided"}</p>
              <p>{product.type || attributes.type || "Type not provided"}</p>
            </div>
          </div>

          <div className="measurements">
            <h3>Measurements</h3>
            <p>{product.measurements || "No measurements provided."}</p>
            <small>
              Please check the product details before purchasing.
            </small>
          </div>

          <div className="details-note">
            <h3>The details worth knowing</h3>
            <p>
              {details.length
                ? details.join(" · ")
                : "No additional condition details were provided."}
            </p>
          </div>

          <div className="seller-information">
            <div className="seller-avatar">
              {product.seller?.profileImageUrl ? (
                <img src={product.seller.profileImageUrl} alt="" />
              ) : (
                sellerName
                  .slice(0, 1)
                  .toUpperCase()
              )}
            </div>
            <div>
              <strong>
                {sellerName}
              </strong>
              <p>{seller?.city || ""}</p>
            </div>
          </div>

          <div className="details-actions">

            <button
              type="button"
              className="evaluate-product"
              onClick={onEvaluate}
            >
              Evaluate Product
            </button>

            {onEdit && (
              <button
                type="button"
                className="edit-product"
                onClick={handleEdit}
              >
                Edit Product
              </button>
            )}

          </div>

          <div className="details-disclaimer">
            <p>
              Review the seller-provided product details before making a decision.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
