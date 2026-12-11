import { API_ENDPOINTS } from "@/shared/constants/api-urls";
import { httpClient, HttpClientError } from "@/shared/services/http-client";
import type { AuthResponse, User } from "@/shared/types/auth.types";

export interface SuperAdminLoginPayload {
  identifier?: string;
  email?: string;
  username?: string;
  password: string;
  role?: "SUPERADMIN";
}

export interface SuperAdminSessionInfo {
  ip_address: string;
  user_agent: string;
  last_login: string | null;
  login_count: number;
}

export interface SuperAdminProfileEnvelope {
  success: boolean;
  data: {
    account: User;
    session?: SuperAdminSessionInfo;
  };
}

export async function loginSuperAdmin(identifierOrPayload: string | SuperAdminLoginPayload, password?: string) {
  const identifier = typeof identifierOrPayload === "string" ? identifierOrPayload : identifierOrPayload.identifier ?? identifierOrPayload.email ?? identifierOrPayload.username ?? "";
  return httpClient.login({ identifier, password: typeof identifierOrPayload === "string" ? password ?? "" : identifierOrPayload.password, role: "SUPERADMIN" });
}

export async function logoutSuperAdmin() {
  await httpClient.getCsrfToken();
  return httpClient.request<{ success: boolean; data?: { logged_out: boolean } }>(API_ENDPOINTS.saLogout, { method: "POST", body: JSON.stringify({ role: "SUPERADMIN" }) });
}

export async function getSuperAdminSession() {
  try {
    return await httpClient.request<SuperAdminProfileEnvelope>(API_ENDPOINTS.saProfile, { method: "GET", cache: "no-store" });
  } catch (error) {
    if (error instanceof HttpClientError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

export async function updateSuperAdminProfile(payload: {
  full_name?: string
  email?: string
  phone?: string | null
  phone_verified?: boolean
  acoustic_alerts_enabled?: boolean
  sms_alerts_enabled?: boolean
}) {
  await httpClient.getCsrfToken();
  return httpClient.request<SuperAdminProfileEnvelope>(API_ENDPOINTS.saProfile, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function requestSuperAdminPasswordReset(email: string) {
  await httpClient.getCsrfToken();
  return httpClient.request<{ success: boolean }>(
    API_ENDPOINTS.saPasswordResetRequest,
    {
      method: "POST",
      body: JSON.stringify({ email, role: "SUPERADMIN" }),
    },
  );
}

export async function updateSuperAdminPassword(currentPassword: string, newPassword: string) {
  await httpClient.getCsrfToken();
  return httpClient.request<{ success: boolean; data: { password_changed: boolean } }>(API_ENDPOINTS.saProfile, {
    method: "PATCH",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
}

export async function revokeOtherSuperAdminSessions() {
  await httpClient.getCsrfToken();
  return httpClient.request<{ success: boolean; data: { sessions_revoked: boolean } }>(API_ENDPOINTS.saProfile, {
    method: "PATCH",
    body: JSON.stringify({ action: "revoke_other_sessions" }),
  });
}

export const saAuthApi = {
  login: loginSuperAdmin,
  logout: logoutSuperAdmin,
  getSession: getSuperAdminSession,
  getProfile: getSuperAdminSession,
  updateProfile: updateSuperAdminProfile,
  updatePassword: updateSuperAdminPassword,
  requestPasswordReset: requestSuperAdminPasswordReset,
  revokeOtherSessions: revokeOtherSuperAdminSessions,
  me: getSuperAdminSession,
  ensureCsrfToken: () => httpClient.getCsrfToken(),
};