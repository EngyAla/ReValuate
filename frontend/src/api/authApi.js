import api from "./axiosInstance";
import { clearAuthTokens, getRefreshToken, setAuthTokens } from "./tokenStore";
import {
  isDevelopmentAuthMockEnabled,
  mockLogin,
  mockRegister,
  mockRequestPasswordReset,
  mockResetPassword,
} from "./devAuthMock";

function getData(response) {
  return response.data?.data;
}

export async function login(payload) {
  if (isDevelopmentAuthMockEnabled()) {
    clearAuthTokens();
    return mockLogin(payload);
  }

  const data = getData(await api.post("/auth/login", payload));
  if (!data?.accessToken || !data?.refreshToken) {
    throw new Error("The login response did not contain valid session tokens.");
  }

  setAuthTokens(data);
  return data;
}

export async function register(payload) {
  if (isDevelopmentAuthMockEnabled()) {
    clearAuthTokens();
    return mockRegister(payload);
  }

  const data = getData(await api.post("/auth/register", payload));
  if (!data?.user) {
    throw new Error("The registration response did not contain a user.");
  }

  const hasAccessToken = Boolean(data.accessToken);
  const hasRefreshToken = Boolean(data.refreshToken);
  if (hasAccessToken !== hasRefreshToken) {
    throw new Error("The registration response contained an incomplete session.");
  }
  if (hasAccessToken) {
    setAuthTokens(data);
  }

  return data;
}

export async function requestPasswordReset(email) {
  if (isDevelopmentAuthMockEnabled()) {
    return mockRequestPasswordReset(email);
  }
  return api.post("/auth/forgot-password", { email });
}

export async function resetPassword(payload) {
  if (isDevelopmentAuthMockEnabled()) {
    return mockResetPassword(payload);
  }
  return api.post("/auth/reset-password", payload);
}

export async function logout() {
  if (isDevelopmentAuthMockEnabled()) {
    clearAuthTokens();
    return;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearAuthTokens();
    return;
  }

  try {
    await api.post("/auth/logout", { refreshToken });
  } finally {
    clearAuthTokens();
  }
}

export { clearAuthTokens };
