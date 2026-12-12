/**
 * Mapping between backend role codes and the roles the UI already uses.
 *
 * Backend (app/core/roles.py): STUDENT | ACADEMIC_STAFF | STUDENT_AFFAIRS | IT_SUPPORT | ADMIN.
 * UI (types/auth.ts AppRole): CANDIDATE | ACADEMIC_STAFF | STUDENT_AFFAIRS | ADMIN — "CANDIDATE"
 * is the legacy name of the student area (/candidate/*) and is kept to avoid a wide rename.
 * STUDENT_AFFAIRS (Công tác sinh viên) shares the academic staff area (/staff/*). IT_SUPPORT
 * (Trung tâm CNTT) uses the same area but only its ticket queue (TICKET_ONLY_ROLES).
 */

import type { AppRole, AppUser } from "../types/auth.ts";
import type { ApiUser } from "./apiClient.ts";

export function toClientRole(apiRole: string): AppRole | null {
  switch (apiRole) {
    case "STUDENT":
      return "CANDIDATE";
    case "ACADEMIC_STAFF":
      return "ACADEMIC_STAFF";
    case "STUDENT_AFFAIRS":
      return "STUDENT_AFFAIRS";
    case "IT_SUPPORT":
      return "IT_SUPPORT";
    case "ADMIN":
      return "ADMIN";
    default:
      return null;
  }
}

/** Roles that use the academic staff area (/staff/*); mirrors STAFF_ROLES in app/core/roles.py. */
export const STAFF_AREA_ROLES: readonly AppRole[] = ["ACADEMIC_STAFF", "STUDENT_AFFAIRS", "IT_SUPPORT"];

/** Staff-area roles that only work support tickets (no documents, FAQ or reports). */
export const TICKET_ONLY_ROLES: readonly AppRole[] = ["IT_SUPPORT"];

export function isTicketOnlyRole(role: AppRole | null | undefined): boolean {
  return role != null && TICKET_ONLY_ROLES.includes(role);
}

const ROLE_LABELS: Record<AppRole, string> = {
  ADMIN: "Quản trị viên",
  ACADEMIC_STAFF: "Cán bộ học vụ",
  STUDENT_AFFAIRS: "Công tác sinh viên",
  IT_SUPPORT: "Trung tâm CNTT",
  CANDIDATE: "Sinh viên",
};

export function roleLabel(role: AppRole): string {
  return ROLE_LABELS[role];
}

export function getRedirectPathForRole(role: AppRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "ACADEMIC_STAFF":
    case "STUDENT_AFFAIRS":
      return "/staff/dashboard";
    case "IT_SUPPORT":
      return "/staff/tickets";
    case "CANDIDATE":
    default:
      return "/candidate";
  }
}

const AVATARS: Record<AppRole, string> = {
  ADMIN: "/asset/logo-dark.svg",
  ACADEMIC_STAFF: "/asset/logo-dark.svg",
  STUDENT_AFFAIRS: "/asset/logo-dark.svg",
  IT_SUPPORT: "/asset/logo-dark.svg",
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
