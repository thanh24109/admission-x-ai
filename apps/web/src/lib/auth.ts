import { createAuthClient } from "@/lib/apiClient";

export { ApiError, NETWORK_ERROR_MESSAGE } from "@/lib/apiClient";
export { getRedirectPathForRole, safeNextPath, toClientRole, toClientUser } from "@/lib/authRoles";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Single shared client: holds the in-memory access token for the whole app. */
export const authClient = createAuthClient({ baseUrl: API_BASE_URL });

export interface RegisterCredentials {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  agreeTerms: boolean;
}

/**
 * Registration and password reset. The backend endpoints for these are not implemented yet
 * (docs/auth/03-auth-implementation.md §7); login/refresh/logout go through `authClient`.
 */
class AuthService {
  async register(credentials: RegisterCredentials): Promise<unknown> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: credentials.fullName,
          email: credentials.email,
          phone: credentials.phone,
          password: credentials.password,
          // Role is always strictly candidate for public self-registration
          role: "candidate",
        }),
      });

      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Backend auth endpoint not yet connected
    }

    throw new Error(
      "Hệ thống đăng ký tài khoản đang được bảo trì. Vui lòng liên hệ ban tuyển sinh hoặc trải nghiệm với tư cách Khách."
    );
  }

  async requestPasswordReset(email: string): Promise<{ success: boolean }> {
    try {
      await fetch(`${API_BASE_URL}/api/v1/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
      // Silent catch to prevent email enumeration
    }
    // Always return success to prevent email enumeration
    return { success: true };
  }
}

export const authService = new AuthService();
