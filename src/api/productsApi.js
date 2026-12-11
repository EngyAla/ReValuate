import api from "./axiosInstance";

function getData(response) {
  return response.data?.data;
}

export async function getProducts(filters = {}) {
  const response = await api.get("/products", { params: filters });
  return {
    items: getData(response) || [],
    meta: response.data?.meta || null,
  };
}

export async function getMyProducts(filters = {}) {
  const response = await api.get("/users/me/products", { params: filters });
  return {
    items: getData(response) || [],
    meta: response.data?.meta || null,
  };
}

export async function getProduct(productId) {
  return getData(await api.get(`/products/${encodeURIComponent(productId)}`));
}

export async function createProduct(payload, images) {
  const body = new FormData();
  body.append("payload", JSON.stringify(payload));
  images.forEach((image) => body.append("images", image));

  return getData(await api.post("/products", body));
}

export async function updateProduct(productId, changes) {
  return getData(
    await api.patch(`/products/${encodeURIComponent(productId)}`, changes)
  );
}

export async function deleteProduct(productId) {
  await api.delete(`/products/${encodeURIComponent(productId)}`);
}

export async function getCatalogOptions() {
  return getData(await api.get("/catalog/options"));
}
