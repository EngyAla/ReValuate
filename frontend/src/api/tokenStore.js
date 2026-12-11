let accessToken = null;
let refreshToken = null;

export function setAuthTokens(session) {
  accessToken = session.accessToken;
  refreshToken = session.refreshToken;
}

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  return refreshToken;
}

export function clearAuthTokens() {
  accessToken = null;
  refreshToken = null;
}
