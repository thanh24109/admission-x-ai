/**
 * Admin user management API client (/api/v1/admin/*, ADMIN role only).
 *
 * Takes the `authFetch` of useAuth() so every call carries the access token and refreshes it
 * when needed. Failures throw ApiError with the backend's Vietnamese message.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import {
  buildListQuery,
  toAdminUser,
  toApiRole,
  toCreatePayload,
  toRoleInfo,
  toUpdatePayload,
  toUserActivity,
  toUserList,
  toUserStats,
} from "../lib/adminUsers.ts";
import type {
  ApiActivity,
  ApiAdminUser,
  ApiAdminUserPage,
  ApiRole,
  ApiUserStats,
  ListParams,
  UserListResult,
} from "../lib/adminUsers.ts";
import type {
  AdminUser,
  CreateUserInput,
  RoleInfo,
  TemporaryPasswordResult,
  UserActivity,
  UserRoleType,
  UserStats,
} from "../types/user.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const BASE = "/api/v1/admin/users";

export interface AdminUserService {
  getStats(): Promise<UserStats>;
  listUsers(params: ListParams): Promise<UserListResult>;
  getDepartments(): Promise<string[]>;
  getUser(id: string, orderNumber?: number): Promise<AdminUser>;
  createUser(input: CreateUserInput): Promise<TemporaryPasswordResult>;
  /** Sends only the changed fields; resolves with `original` when nothing changed. */
  updateUser(original: AdminUser, input: CreateUserInput): Promise<AdminUser>;
  deleteUser(id: string): Promise<void>;
  changeRole(user: AdminUser, role: UserRoleType): Promise<AdminUser>;
  lockUser(user: AdminUser, reason?: string): Promise<AdminUser>;
  unlockUser(user: AdminUser): Promise<AdminUser>;
  resetPassword(user: AdminUser): Promise<TemporaryPasswordResult>;
  getActivities(id: string, limit?: number): Promise<UserActivity[]>;
  getRoles(): Promise<RoleInfo[]>;
}

export function createAdminUserService(authFetch: AuthFetch): AdminUserService {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await authFetch(path, {
        ...init,
        headers: init.body ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  const send = <T>(method: string, path: string, body?: unknown) =>
    request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

  return {
    async getStats() {
      return toUserStats(await request<ApiUserStats>(`${BASE}/stats`));
    },

    async listUsers(params) {
      return toUserList(await request<ApiAdminUserPage>(`${BASE}?${buildListQuery(params)}`));
    },

    getDepartments() {
      return request<string[]>(`${BASE}/departments`);
    },

    async getUser(id, orderNumber = 0) {
      return toAdminUser(await request<ApiAdminUser>(`${BASE}/${id}`), orderNumber);
    },

    async createUser(input) {
      const body = await send<{ user: ApiAdminUser; temporary_password: string }>(
        "POST",
        BASE,
        toCreatePayload(input)
      );
      return { user: toAdminUser(body.user, 0), temporaryPassword: body.temporary_password };
    },

    async updateUser(original, input) {
      const changes = toUpdatePayload(input, original);
      if (Object.keys(changes).length === 0) return original;
      const updated = await send<ApiAdminUser>("PATCH", `${BASE}/${original.id}`, changes);
      return toAdminUser(updated, original.orderNumber);
    },

    async deleteUser(id) {
      await send<void>("DELETE", `${BASE}/${id}`);
    },

    async changeRole(user, role) {
      const updated = await send<ApiAdminUser>("PATCH", `${BASE}/${user.id}/role`, {
        role: toApiRole(role),
      });
      return toAdminUser(updated, user.orderNumber);
    },

    async lockUser(user, reason) {
      const updated = await send<ApiAdminUser>("POST", `${BASE}/${user.id}/lock`, {
        reason: reason?.trim() || null,
      });
      return toAdminUser(updated, user.orderNumber);
    },

    async unlockUser(user) {
      const updated = await send<ApiAdminUser>("POST", `${BASE}/${user.id}/unlock`);
      return toAdminUser(updated, user.orderNumber);
    },

    async resetPassword(user) {
      const body = await send<{ user: ApiAdminUser; temporary_password: string }>(
        "POST",
        `${BASE}/${user.id}/reset-password`
      );
      return {
        user: toAdminUser(body.user, user.orderNumber),
        temporaryPassword: body.temporary_password,
      };
    },

    async getActivities(id, limit = 50) {
      const entries = await request<ApiActivity[]>(`${BASE}/${id}/activities?limit=${limit}`);
      return entries.map(toUserActivity);
    },

    async getRoles() {
      const roles = await request<ApiRole[]>("/api/v1/admin/roles");
      return roles.map(toRoleInfo).filter((role): role is RoleInfo => role !== null);
    },
  };
}
