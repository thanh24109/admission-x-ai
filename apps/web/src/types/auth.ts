/**
 * UI-side auth types.
 *
 * AppRole uses the UI vocabulary: "CANDIDATE" is the legacy name of the student area
 * (/candidate/*); the backend calls it STUDENT (mapping in lib/authRoles.ts).
 */
export type AppRole = "ADMIN" | "CANDIDATE" | "ACADEMIC_STAFF" | "STUDENT_AFFAIRS" | "IT_SUPPORT";

/** Backend role codes (apps/api/app/core/roles.py). */
export type ApiRole = "ADMIN" | "ACADEMIC_STAFF" | "STUDENT_AFFAIRS" | "IT_SUPPORT" | "STUDENT";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  avatarUrl?: string;
  /** Signed in with a temporary password that must be changed first. */
  mustChangePassword?: boolean;
}

export interface AuthContextType {
  user: AppUser | null;
  role: AppRole | null;
  isAuthenticated: boolean;
  /** True until the initial silent refresh has finished. */
  isLoading: boolean;
  /** Login with email/password; resolves with the signed-in user. */
  login: (email: string, password: string, rememberMe: boolean) => Promise<AppUser>;
  /** Login of a student with the Google account of their personal email. */
  loginWithGoogle: (credential: string, rememberMe: boolean) => Promise<AppUser>;
  /** Passwordless login into a seeded demo account (backend: dev + DEMO_LOGIN_ENABLED). */
  loginAsDemo: (apiRole: ApiRole) => Promise<AppUser>;
  logout: () => Promise<void>;
  /** Revoke every session of the current user (all devices). */
  logoutAll: () => Promise<void>;
  /** Replace the password (clears mustChangePassword); rejects with ApiError. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** fetch() against the API with the access token attached and automatic refresh. */
  authFetch: (path: string, init?: RequestInit) => Promise<Response>;
}
