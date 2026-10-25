/**
 * Mapping between backend role codes and the roles the UI already uses.
 *
 * Backend (app/core/roles.py): STUDENT | ACADEMIC_STAFF | ADMIN.
 * UI (types/auth.ts AppRole): CANDIDATE | ACADEMIC_STAFF | ADMIN — "CANDIDATE" is the
 * legacy name of the student area (/candidate/*) and is kept to avoid a wide rename.
 */

import type { AppRole, AppUser } from "../types/auth.ts";
import type { ApiUser } from "./apiClient.ts";

export function toClientRole(apiRole: string): AppRole | null {
  switch (apiRole) {
    case "STUDENT":
      return "CANDIDATE";
    case "ACADEMIC_STAFF":
      return "ACADEMIC_STAFF";
    case "ADMIN":
      return "ADMIN";
    default:
      return null;
  }
}

export function getRedirectPathForRole(role: AppRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "ACADEMIC_STAFF":
      return "/staff/dashboard";
    case "CANDIDATE":
    default:
      return "/candidate";
  }
}

const AVATARS: Record<AppRole, string> = {
  ADMIN: "/asset/logo-dark.svg",
  ACADEMIC_STAFF: "/asset/logo-dark.svg",
  CANDIDATE: "/asset/candidate-avatar.jpg",
};

/** Returns null when the backend role has no UI area (the user is then treated as signed out). */
export function toClientUser(apiUser: ApiUser): AppUser | null {
  const role = toClientRole(apiUser.role);
  if (!role) return null;
  return {
    id: apiUser.id,
    name: apiUser.full_name || apiUser.email,
    email: apiUser.email,
    role,
    avatarUrl: AVATARS[role],
    mustChangePassword: Boolean(apiUser.must_change_password),
  };
}

/**
 * Accept only same-origin absolute paths for post-login redirects (no "//host", no scheme,
 * no backslashes), so ?next= cannot be abused as an open redirect.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  if (raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) return null;
  if (raw.startsWith("/login")) return null;
  return raw;
}
