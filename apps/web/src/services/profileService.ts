/**
 * The signed-in user's own profile (/api/v1/me/profile).
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's message.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { toProfilePatch, toStudentProfile } from "../lib/studentProfile.ts";
import type { ApiProfile, StudentProfile } from "../lib/studentProfile.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const PATH = "/api/v1/me/profile";

export interface ProfileService {
  getProfile(): Promise<StudentProfile>;
  /** Sends only the changed fields; resolves with `original` when nothing changed. */
  updateProfile(original: StudentProfile, next: StudentProfile): Promise<StudentProfile>;
}

export function createProfileService(authFetch: AuthFetch): ProfileService {
  async function request(init: RequestInit = {}): Promise<StudentProfile> {
    let response: Response;
    try {
      response = await authFetch(PATH, {
        ...init,
        headers: init.body ? { "Content-Type": "application/json" } : undefined,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    return toStudentProfile((await response.json()) as ApiProfile);
  }

  return {
    getProfile: () => request(),
    async updateProfile(original, next) {
      const patch = toProfilePatch(next, original);
      if (Object.keys(patch).length === 0) return original;
      return request({ method: "PATCH", body: JSON.stringify(patch) });
    },
  };
}
