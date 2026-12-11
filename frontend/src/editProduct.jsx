import { useState } from "react";
import "./editProduct.css";
import { getApiErrorMessage } from "./api/apiError";
import { normalizeCatalogOption } from "./api/mappers";

const fields = [
  {
    title: "Basic information",
    items: [
      { name: "name", label: "Product name", type: "text" },
      {
        name: "category",
        label: "Category",
        options: ["Ladies", "Men", "Children", "Unisex"],
      },
      {
        name: "brand",
        label: "Brand",
        options: ["Other", "H&M", "Zara", "Nike", "Adidas", "Lindex", "Kappahl"],
      },
      {
        name: "type",
        label: "Type",
        options: ["Jacket", "Shirt", "Dress", "Jeans", "Trousers", "Skirt", "Other"],
      },
      {
        name: "size",
        label: "Size",
        options: ["KIDS", "XS", "S", "M", "L", "XL", "2XL", "3XL+", "ONESIZE"],
      },
      {
        name: "season",
        label: "Season",
        options: ["All", "Summer", "Spring", "Autumn", "Winter"],
      },
      {
        name: "material",
        label: "Material",
        type: "text",
      },
      {
        name: "colors",
        label: "Colors",
        type: "text",
      },
    ],
  },
  {
    title: "Clothing characteristics",
    items: [
      {
        name: "cut",
        label: "Cut",
        options: ["Regular", "Slim", "Oversized", "Loose", "Other"],
      },
      {
        name: "pattern",
        label: "Pattern",
        options: ["Plain", "Striped", "Floral", "Printed", "Checked", "Other"],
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
    ],
  },
  {
    title: "Condition and damage",
    items: [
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
    ],
  },
];

function getInitialValues(product) {
  const attributes = product.attributes || {};
  const toText = (value) => Array.isArray(value) ? value.join(", ") : value ?? "";
  const styleHoles = attributes.styleHoles;

  return {
    name: product.name || "",
    category: attributes.category || product.category || "",
    brand: attributes.brand || product.brand || "",
    type: attributes.type || product.type || "",
    size: attributes.size || product.size || "",
    season: attributes.season || "",
    material: attributes.material || "",
    colors: toText(attributes.colors),
    cut: toText(attributes.cut),
    pattern: attributes.pattern || "",
    trend: attributes.trend || "",
    styleHoles:
      typeof styleHoles === "boolean"
        ? styleHoles ? "Yes" : "No"
        : styleHoles || "",
    condition: String(attributes.condition ?? product.condition ?? "").replace(/^Condition\s+/i, ""),
    stains: attributes.stains || "",
    smell: attributes.smell || "",
    pilling: attributes.pilling || "",
    holes: attributes.holes || "",
  };
}

function getFieldOptions(field, catalogOptions) {
  const options = catalogOptions?.[field.name];
  if (!field.options) return undefined;

  return (Array.isArray(options) && options.length > 0
    ? options
    : field.options
  ).map(normalizeCatalogOption);
}

export default function EditProduct({
  product,
  onCancel,
  onSave,
  catalogOptions,
}) {
  const [form, setForm] = useState(() => getInitialValues(product));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleChange = (name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Product name is required.");
      return;
    }

    setSaving(true);
    const updatedProduct = {
      ...product,
      name: form.name.trim(),
      category: form.category,
      brand: form.brand,
      type: form.type,
      size: form.size,
      condition: form.condition,
      attributes: {
        ...(product.attributes || {}),
        ...form,
      },
    };

    try {
      await onSave(updatedProduct);
    } catch (saveError) {
      setError(getApiErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="edit-product-page">
      <div className="edit-product-heading">
        <span className="edit-eyebrow">MY PRODUCTS</span>
        <h1>Edit product</h1>
        <p>All 16 fields remain available. The API example currently confirms PATCH for Condition and Stains only.</p>
      </div>

      <form onSubmit={handleSubmit}>
        {fields.map((section) => (
          <div className="edit-form-card" key={section.title}>
            <h3>{section.title}</h3>

            <div className="edit-fields-grid">
              {section.items.map((field) => {
                const options = getFieldOptions(field, catalogOptions);
                return (
                <div
                  className={`edit-field ${
                    field.name === "holes" ? "full-width" : ""
                  }`}
                  key={field.name}
                >
                  <label htmlFor={`edit-${field.name}`}>
                    {field.label}
                  </label>

                  {options ? (
                    <select
                      id={`edit-${field.name}`}
                      value={form[field.name]}
                      onChange={(e) =>
                        handleChange(field.name, e.target.value)
                      }
                    >
                      <option value="">Select {field.label.toLowerCase()}</option>
                      {form[field.name] &&
                        !options.some(
                          (option) => option.value === form[field.name]
                        ) && (
                          <option value={form[field.name]}>
                            {form[field.name]}
                          </option>
                        )}

                      {options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`edit-${field.name}`}
                      type="text"
                      value={form[field.name]}
                      onChange={(e) =>
                        handleChange(field.name, e.target.value)
                      }
                      placeholder={`Enter ${field.label.toLowerCase()}`}
                    />
                  )}
                </div>
                );
              })}
            </div>
          </div>
        ))}

        {error && <p className="edit-error">{error}</p>}
        <p className="edit-api-note">
          Other changed fields are not sent until the backend team confirms they are supported.
        </p>

        <div className="edit-actions">
          <button
            type="button"
            className="edit-cancel-btn"
            onClick={onCancel}
          >
            Cancel
          </button>

          <button type="submit" className="edit-update-btn" disabled={saving}>
            {saving ? "Saving..." : "Update Product"}
          </button>
        </div>
      </form>
    </section>
  );
}
