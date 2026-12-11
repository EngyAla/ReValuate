import axios from "axios";
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  setAuthTokens,
} from "./tokenStore";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (import.meta.env.DEV ? "/api/v1" : "")
).replace(/\/+$/, "");

export class ApiSecurityError extends Error {
  constructor() {
    super("HTTPS is required before sending credentials or account data.");
    this.name = "ApiSecurityError";
    this.code = "HTTPS_REQUIRED";
  }
}

function isHttpsBaseUrl(baseURL = API_BASE_URL) {
  try {
    return new URL(baseURL).protocol === "https:";
  } catch {
    return false;
  }
}

function getRequestPath(config) {
  const baseURL = config.baseURL || API_BASE_URL || "/";
  const basePath = new URL(baseURL, "http://localhost").pathname.replace(/\/+$/, "");
  const requestPath = new URL(config.url || "", "http://localhost").pathname.replace(/^\/+/, "");
  return `${basePath}/${requestPath}`.replace(/\/+/g, "/");
}

function isAllowedDevelopmentProxyRequest(config) {
  const method = (config.method || "get").toLowerCase();
  const baseURL = config.baseURL || API_BASE_URL;
  const path = getRequestPath(config);

  return (
    import.meta.env.DEV &&
    baseURL.startsWith("/") &&
    method === "get" &&
    ["/api/v1/health", "/api/v1/catalog/options"].includes(path)
  );
}

function assertSecureTransport(config) {
  if (
    !isHttpsBaseUrl(config.baseURL || API_BASE_URL) &&
    !isAllowedDevelopmentProxyRequest(config)
  ) {
    throw new ApiSecurityError();
  }
}

function isAuthEndpoint(url = "") {
  return /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)$/.test(url);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  assertSecureTransport(config);

  const token = isHttpsBaseUrl(config.baseURL || API_BASE_URL) &&
    !isAuthEndpoint(config.url)
    ? getAccessToken()
    : null;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

let refreshRequest = null;

async function refreshAccessToken() {
  const token = getRefreshToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const config = {
    baseURL: API_BASE_URL,
    method: "post",
    url: "/auth/refresh",
  };
  assertSecureTransport(config);

  const response = await axios.post(
    `${API_BASE_URL}/auth/refresh`,
    { refreshToken: token },
    { timeout: 20000, headers: { Accept: "application/json" } }
  );
  const session = response.data?.data;

  if (!session?.accessToken || !session?.refreshToken) {
    throw new Error("The refresh response did not contain valid session tokens.");
  }

  setAuthTokens(session);
  return session.accessToken;
}

function redirectAfterExpiredSession() {
  clearAuthTokens();
  if (
    typeof window !== "undefined" &&
    !["/login", "/signup", "/forgot-password", "/reset-password"].includes(
      window.location.pathname
    )
  ) {
    window.location.assign("/login?session=expired");
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthRequest = isAuthEndpoint(originalRequest?.url);

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthRequest
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshRequest) {
        refreshRequest = refreshAccessToken().finally(() => {
          refreshRequest = null;
        });
      }

      const newAccessToken = await refreshRequest;
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      redirectAfterExpiredSession();
      return Promise.reject(refreshError);
    }
  }
);

export default api;
