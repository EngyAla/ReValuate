
import { useState } from "react";
import "./addProduct.css";
import { getApiErrorMessage } from "./api/apiError";
import { normalizeCatalogOption } from "./api/mappers";

const initialForm = {
  name: "",
  category: "",
  brand: "",
  type: "",
  size: "",
  season: "",
  material: "",
  colors: "",
  cut: "",
  pattern: "",
  trend: "",
  styleHoles: "",
  condition: "",
  stains: "",
  smell: "",
  pilling: "",
  holes: "",
};

const basicFields = [
  {
    name: "name",
    label: "Product name",
    placeholder: "Enter product name",
    type: "text",
  },
  {
    name: "category",
    label: "Category",
    options: ["Ladies", "Men", "Children", "Unisex"],
  },
  {
    name: "brand",
    label: "Brand",
    options: ["H&M", "Zara", "Nike", "Adidas", "Lindex", "Other"],
  },
  {
    name: "type",
    label: "Type",
    options: [
      "Jacket", "Shirt", "T-shirt", "Dress", "Jeans",
      "Trousers", "Skirt", "Shoes", "Bag", "Other",
    ],
  },
  {
    name: "size",
    label: "Size",
    options: [
      "KIDS", "XS", "S", "M", "L", "XL", "2XL", "3XL+", "ONESIZE",
    ],
  },
  {
    name: "season",
    label: "Season",
    options: ["All", "Summer", "Spring", "Autumn", "Winter"],
  },
  {
    name: "material",
    label: "Material",
    options: [
      "100% Cotton", "Linen", "Polyester", "Denim",
      "Leather", "Wool", "Silk", "Other",
    ],
  },
  {
    name: "colors",
    label: "Colors",
    options: [
      "Black", "White", "Blue", "Red", "Green",
      "Brown", "Beige", "Pink", "Grey", "Other",
    ],
  },
];

const characteristicFields = [
  {
    name: "cut",
    label: "Cut",
    options: ["Regular", "Slim", "Loose", "Oversized"],
  },
  {
    name: "pattern",
    label: "Pattern",
    options: ["Plain", "Striped", "Floral", "Checked", "Printed"],
  },
  {
    name: "trend",
    label: "Trend",
    options: ["No Trend", "Denim", "Sports", "70S", "80S", "90S", "Leather"],
  },
  {
    name: "styleHoles",
    label: "Style holes",
    options: ["Yes", "No"],
  },
  {
    name: "condition",
    label: "Condition",
    options: ["1", "2", "3", "4", "5"],
  },
  {
    name: "stains",
    label: "Stains",
    options: ["No Stains", "Minor", "Major"],
  },
  {
    name: "smell",
    label: "Smell",
    options: ["No Smell", "Minor", "Major"],
  },
  {
    name: "pilling",
    label: "Pilling",
    options: ["1", "2", "3", "4", "5"],
  },
  {
    name: "holes",
    label: "Holes",
    options: ["No Holes", "Minor", "Major"],
  },
];

function FormField({ field, value, onChange, className = "" }) {
  return (
    <div className={`add-field ${className}`}>
      <label htmlFor={field.name}>{field.label}</label>

      {field.options ? (
        <select
          id={field.name}
          name={field.name}
          value={value}
          onChange={onChange}
          required
        >
          <option value="">Select {field.label.toLowerCase()}</option>

          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={field.name}
          name={field.name}
          type={field.type || "text"}
          placeholder={field.placeholder}
          value={value}
          onChange={onChange}
          required
        />
      )}
    </div>
  );
}

function getFieldOptions(field, catalogOptions) {
  if (!field.options) return field;

  const options = catalogOptions?.[field.name];

  return {
    ...field,
    options: (Array.isArray(options) && options.length > 0
      ? options
      : field.options
    ).map(normalizeCatalogOption),
  };
}

export default function AddProduct({
  onPublish,
  onDone,
  onViewDashboard,
  onViewProducts,
  onViewProduct,
  catalogOptions,
}) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initialForm);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);
  const [publishedProduct, setPublishedProduct] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const stepContent = [
    {
      title: "Basic information",
      description: "Describe the item. These details are used by both models.",
    },
    {
      title: "Clothing characteristics",
      description: "Tell us about the cut, condition and any damage.",
    },
    {
      title: "Review product information",
      description: "Check all 16 model inputs before you submit.",
    },
  ][step - 1];

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  const handleImages = async (e) => {
    const input = e.target;
    const selectedFiles = Array.from(input.files || []);

    if (selectedFiles.some(
      (file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )) {
      setError("Please select JPG, PNG or WebP images.");
      input.value = "";
      return;
    }

    if (selectedFiles.some((file) => file.size > 10 * 1024 * 1024)) {
      setError("Each image must be smaller than 10 MB.");
      input.value = "";
      return;
    }

    try {
      const urls = await Promise.all(
        selectedFiles.map((file) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () => {
              if (typeof reader.result === "string") {
                resolve(reader.result);
              } else {
                reject(new Error("Unable to read image data."));
              }
            };
            reader.onerror = () =>
              reject(reader.error || new Error("Unable to read image file."));

            reader.readAsDataURL(file);
          })
        )
      );

      setImages((previous) => [...previous, ...selectedFiles]);
      setPreviews((previous) => [...previous, ...urls]);
      setError("");
    } catch {
      setError("Unable to read selected image. Please try another file.");
    } finally {
      input.value = "";
    }
  };

  const removeImage = (index) => {
    setImages((previous) => previous.filter((_, i) => i !== index));
    setPreviews((previous) => previous.filter((_, i) => i !== index));
  };

  const validateStep = () => {
    const fields = step === 1 ? basicFields : characteristicFields;

    const missing = fields.find((field) => !form[field.name]?.trim());

    if (missing) {
      setError(`Please complete ${missing.label}.`);
      return false;
    }

    if (step === 1 && images.length === 0) {
      setError("Please upload at least one product image.");
      return false;
    }

    setError("");
    return true;
  };

  const handleNext = () => {
    if (validateStep()) {
      setStep((previous) => previous + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePublish = async () => {
    const product = {
      id: Date.now(),
      name: form.name,
      price: null,
      size: form.size,
      condition: `Condition ${form.condition}`,
      category: form.category,
      brand: form.brand,
      type: form.type,
      seller: "You",
      image: previews[0] || "",
      attributes: { ...form },
    };

    setPublishing(true);
    setError("");
    try {
      const createdProduct = await onPublish?.(product, images);
      if (!createdProduct) {
        throw new Error("The product was not returned by the API.");
      }
      setPublishedProduct(createdProduct);
      setPublished(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (publishError) {
      setError(getApiErrorMessage(publishError));
    } finally {
      setPublishing(false);
    }
  };

  if (published) {
    return (
      <section className="add-success">
        <h1>A new chapter starts here.</h1>

        <div className="success-alert">
          <strong>You're all set.</strong>
          <p>Your product has been published.</p>
        </div>

        <p>
          Your listing for <strong>{publishedProduct?.name}</strong> is now
          available in your products.
        </p>

        <div className="success-actions">
          <button type="button" className="success-dashboard-button" onClick={onViewDashboard || onDone}>
            View Dashboard
          </button>
          <button
            type="button"
            className="success-products-button"
            onClick={onViewProducts || onDone}
          >
            View All Products
          </button>
          <button
            type="button"
            className="success-product-button"
            onClick={() => onViewProduct ? onViewProduct(publishedProduct) : onDone?.()}
          >
            View Product
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="add-product-page">

      <div className="add-page-heading">
        <span className="eyebrow">ADD PRODUCT</span>
        <h1>{stepContent.title}</h1>
        <p>{stepContent.description}</p>
      </div>

      <div className="add-progress">
        {[
          "Basic information",
          "Clothing characteristics",
          "Review",
        ].map((label, index) => {
          const currentStep = index + 1;
          const className =
            currentStep === step
              ? "active"
              : currentStep < step
                ? "completed"
                : "";

          return (
            <div className={`progress-step ${className}`} key={label}>
              <span>{currentStep}</span>
              <p>{label}</p>
            </div>
          );
        })}
      </div>

      <div className={`add-form-card${step === 3 ? " add-review-step" : ""}`}>

        {step === 1 && (
          <>
            <h3 className="form-subtitle">Item details</h3>

            <div className="add-fields-grid">
              {basicFields.map((field) => (
                <FormField
                  key={field.name}
                  field={getFieldOptions(field, catalogOptions)}
                  value={form[field.name]}
                  onChange={handleChange}
                />
              ))}
            </div>

            <div className="upload-section">
              <h3 className="form-subtitle">Product image</h3>

              <label className="upload-box" htmlFor="product-images">
                <span className="upload-icon">↑</span>
                <strong>Drop your clothing photos here</strong>
                <p>
                  Front, back and close-up details
                </p>
                <small>JPG, PNG or WebP · Up to 10 MB each</small>

                <span className="upload-browse">Browse images</span>
              </label>

              <input
                id="product-images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={handleImages}
              />

              {previews.length > 0 && (
                <div className="uploaded-images">
                  {previews.map((preview, index) => (
                    <div className="uploaded-image" key={preview}>
                      <img src={preview} alt={`Product ${index + 1}`} />

                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        aria-label="Remove image"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <small className="image-note">
                The image is shown on the listing only. It is not used by the models.
              </small>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h3 className="form-subtitle">Style</h3>

            <div className="add-fields-grid">
              {characteristicFields.slice(0, 4).map((field) => (
                <FormField
                  key={field.name}
                  field={getFieldOptions(field, catalogOptions)}
                  value={form[field.name]}
                  onChange={handleChange}
                />
              ))}
            </div>

            <h3 className="form-subtitle damage-heading">
              Condition and damage
            </h3>

            <div className="add-fields-grid">
              {characteristicFields.slice(4).map((field) => (
                <FormField
                  key={field.name}
                  field={getFieldOptions(field, catalogOptions)}
                  value={form[field.name]}
                  onChange={handleChange}
                  className={field.name === "holes" ? "full-width" : ""}
                />
              ))}
            </div>

            <p className="required-note">
              All fields are required. Please complete every field to continue.
            </p>
          </>
        )}

        {step === 3 && (
          <>
            <section className="review-section-card">
              <h3>Basic information</h3>
              <div className="review-grid">
                {basicFields.slice(1).map((field) => (
                  <div className="review-item" key={field.name}>
                    <span>{field.label}</span>
                    <strong>{form[field.name]}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="review-section-card">
              <h3>Clothing characteristics</h3>
              <div className="review-grid">
                {characteristicFields.slice(0, 4).map((field) => (
                  <div className="review-item" key={field.name}>
                    <span>{field.label}</span>
                    <strong>{form[field.name]}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="review-section-card">
              <h3>Condition and damage information</h3>
              <div className="review-grid">
                {characteristicFields.slice(4).map((field) => (
                  <div className="review-item" key={field.name}>
                    <span>{field.label}</span>
                    <strong>{form[field.name]}</strong>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {error && (
          <p className="add-error" role="alert">{error}</p>
        )}

        <div className="add-form-actions">
          <button
            type="button"
            className="add-btn add-btn-cancel"
            onClick={onDone}
          >
            Cancel
          </button>

          {step === 1 ? (
            <button
              type="button"
              className="add-btn add-btn-primary"
              onClick={handleNext}
            >
              Next: Characteristics
            </button>
          ) : step === 2 ? (
            <>
              <button
                type="button"
                className="add-btn add-btn-outline"
                onClick={() => {
                  setStep(1);
                  setError("");
                }}
              >
                Back
              </button>
              <button
                type="button"
                className="add-btn add-btn-primary"
                onClick={handleNext}
              >
                Next: Review
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="add-btn add-btn-outline"
                onClick={() => {
                  setStep(1);
                  setError("");
                }}
              >
                Edit Information
              </button>
              <button
                type="button"
                className="add-btn add-btn-primary"
                onClick={handlePublish}
                disabled={publishing}
              >
                {publishing ? "Publishing..." : "Submit Product"}
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
