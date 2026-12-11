export const isDevelopmentAuthMockEnabled = () =>
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_AUTH_MOCK === "true";

function createMockUser({ fullName = "", email = "" } = {}) {
  return {
    id: "development-mock-user",
    fullName: fullName.trim() || "Development User",
    email: email.trim() || "demo@example.invalid",
    city: "",
    profileImageUrl: null,
  };
}

export async function mockRegister(payload) {
  return {
    user: createMockUser(payload),
    mode: "development-mock",
  };
}

export async function mockLogin(payload) {
  return {
    user: createMockUser({ email: payload.email }),
    mode: "development-mock",
  };
}

export async function mockRequestPasswordReset() {
  return { mode: "development-mock" };
}

export async function mockResetPassword() {
  return { mode: "development-mock" };
}
