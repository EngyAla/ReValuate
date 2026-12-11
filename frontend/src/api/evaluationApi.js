import api from "./axiosInstance";

function getData(response) {
  return response.data?.data;
}

export async function predictPrice(productId) {
  return getData(
    await api.post(
      `/products/${encodeURIComponent(productId)}/predictions/price`
    )
  );
}

export async function predictUsage(productId) {
  return getData(
    await api.post(
      `/products/${encodeURIComponent(productId)}/predictions/usage`
    )
  );
}

export async function predictBoth(productId) {
  return getData(
    await api.post(`/products/${encodeURIComponent(productId)}/predictions`)
  );
}

export async function saveEvaluation(productId) {
  return getData(
    await api.post(`/products/${encodeURIComponent(productId)}/evaluations`)
  );
}

export async function getEvaluations(filters = {}) {
  const response = await api.get("/evaluations", { params: filters });
  return {
    items: getData(response) || [],
    meta: response.data?.meta || null,
  };
}

export async function getEvaluation(evaluationId) {
  return getData(
    await api.get(`/evaluations/${encodeURIComponent(evaluationId)}`)
  );
}
