/**
 * Browser auth client for the FastAPI backend (docs/auth/03-auth-implementation.md).
 *
 * - Access token (JWT, ~15 min) lives only in memory, never in localStorage.
 * - Refresh token lives in an HttpOnly cookie set by the API (Path=/api/v1/auth);
 *   every call that needs it uses `credentials: "include"`.
 * - `fetchWithAuth` attaches the bearer token, refreshes once on 401 and retries.
 *   Concurrent callers share a single in-flight refresh.
 *
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

export interface ApiUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: string;
  code?: string | null;
  department?: string | null;
  /** True while the account still uses a temporary password set by an administrator. */
  must_change_password?: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: ApiUser;
}

export interface AuthSession {
  accessToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
  user: ApiUser;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Other fields of the error detail, e.g. `page_count` of confirmation_required. */
  readonly details: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const NETWORK_ERROR_MESSAGE =
  "Không thể kết nối tới máy chủ xác thực. Vui lòng thử lại sau.";

type Listener = (session: AuthSession | null) => void;

export interface AuthClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** Delay before retrying a refresh that lost a race with another tab. */
  raceRetryDelayMs?: number;
}

export interface DemoAccount {
  role: string;
  email: string;
}

export interface AuthClient {
  getSession(): AuthSession | null;
  subscribe(listener: Listener): () => void;
  login(email: string, password: string, rememberMe: boolean): Promise<AuthSession>;
  /** Student login with the ID token of their personal Google account. */
  googleLogin(credential: string, rememberMe: boolean): Promise<AuthSession>;
  /** OAuth client id for Google's button, or null when Google login is off/unreachable. */
  getGoogleClientId(): Promise<string | null>;
  /** Passwordless login into a seeded dev account (API: development + DEMO_LOGIN_ENABLED). */
  demoLogin(role: string, rememberMe: boolean): Promise<AuthSession>;
  /** Demo accounts offered by the API, or [] when demo login is off/unreachable. */
  getDemoAccounts(): Promise<DemoAccount[]>;
  refresh(): Promise<AuthSession | null>;
  logout(): Promise<void>;
  logoutAll(): Promise<void>;
  fetchWithAuth(path: string, init?: RequestInit): Promise<Response>;
  /** Change the password, then refresh so the session carries the updated user. */
  changePassword(currentPassword: string, newPassword: string): Promise<AuthSession | null>;
}

export async function readError(response: Response): Promise<ApiError> {
  let code = "http_error";
  let message = `Yêu cầu thất bại (${response.status}).`;
  let details: Record<string, unknown> = {};
  try {
    const body = await response.json();
    const detail = body?.detail;
    if (detail && typeof detail === "object" && !Array.isArray(detail)) {
      const { code: detailCode, message: detailMessage, ...rest } = detail;
      if (typeof detailCode === "string") code = detailCode;
      if (typeof detailMessage === "string") message = detailMessage;
      details = rest;
    } else if (typeof detail === "string") {
      message = detail;
    }
  } catch {
    // Non-JSON error body: keep the generic message.
  }
  return new ApiError(response.status, code, message, details);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createAuthClient(options: AuthClientOptions): AuthClient {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const now = options.now ?? (() => Date.now());
  const raceRetryDelayMs = options.raceRetryDelayMs ?? 300;

  let session: AuthSession | null = null;
  let refreshInFlight: Promise<AuthSession | null> | null = null;
  const listeners = new Set<Listener>();

  function setSession(next: AuthSession | null): void {
    session = next;
    for (const listener of listeners) listener(next);
  }

  function fromTokenResponse(body: TokenResponse): AuthSession {
    return {
      accessToken: body.access_token,
      expiresAt: now() + body.expires_in * 1000,
      user: body.user,
    };
  }

  async function post(path: string, body?: unknown): Promise<Response> {
    return fetchImpl(`${baseUrl}${path}`, {
      method: "POST",
      credentials: "include",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function doRefresh(): Promise<AuthSession | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response;
      try {
        response = await post("/api/v1/auth/refresh");
      } catch {
        // Network failure: keep the current state, the caller may retry later.
        return session;
      }
      if (response.ok) {
        const next = fromTokenResponse((await response.json()) as TokenResponse);
        setSession(next);
        return next;
      }
      if (response.status === 409 && attempt === 0) {
        // Another tab rotated the cookie a moment ago; the browser now holds the new one.
        await sleep(raceRetryDelayMs);
        continue;
      }
      break;
    }
    setSession(null);
    return null;
  }

  function refresh(): Promise<AuthSession | null> {
    if (!refreshInFlight) {
      refreshInFlight = doRefresh().finally(() => {
        refreshInFlight = null;
      });
    }
    return refreshInFlight;
  }

  async function startSession(path: string, body: unknown): Promise<AuthSession> {
    let response: Response;
    try {
      response = await post(path, body);
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    const next = fromTokenResponse((await response.json()) as TokenResponse);
    setSession(next);
    return next;
  }

  function login(email: string, password: string, rememberMe: boolean) {
    return startSession("/api/v1/auth/login", { email, password, rememberMe });
  }

  function googleLogin(credential: string, rememberMe: boolean) {
    return startSession("/api/v1/auth/google", { credential, rememberMe });
  }

  async function getGoogleClientId(): Promise<string | null> {
    try {
      const response = await fetchImpl(`${baseUrl}/api/v1/auth/google`);
      if (!response.ok) return null;
      const clientId = (await response.json())?.client_id;
      return typeof clientId === "string" && clientId ? clientId : null;
    } catch {
      return null;
    }
  }

  function demoLogin(role: string, rememberMe: boolean) {
    return startSession("/api/v1/auth/demo-login", { role, rememberMe });
  }

  async function getDemoAccounts(): Promise<DemoAccount[]> {
    try {
      const response = await fetchImpl(`${baseUrl}/api/v1/auth/demo-accounts`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      const body = await response.json();
      return Array.isArray(body) ? (body as DemoAccount[]) : [];
    } catch {
      return [];
    }
  }

  async function logout(): Promise<void> {
    try {
      await post("/api/v1/auth/logout");
    } catch {
      // Best effort: the local session is cleared regardless.
    } finally {
      setSession(null);
    }
  }

  async function fetchWithAuth(path: string, init: RequestInit = {}): Promise<Response> {
    const send = (token: string | null) => {
      const headers = new Headers(init.headers);
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return fetchImpl(`${baseUrl}${path}`, { ...init, headers, credentials: "include" });
    };

    let current = session;
    // Refresh slightly before expiry to avoid a guaranteed 401 round trip.
    if (current && current.expiresAt - now() < 30_000) {
      current = await refresh();
    }
    const response = await send(current?.accessToken ?? null);
    if (response.status !== 401 || !current) return response;

    const renewed = await refresh();
    if (!renewed) return response;
    return send(renewed.accessToken);
  }

  async function logoutAll(): Promise<void> {
    try {
      const response = await fetchWithAuth("/api/v1/auth/logout-all", { method: "POST" });
      if (!response.ok && response.status !== 401) throw await readError(response);
    } finally {
      setSession(null);
    }
  }

  async function changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<AuthSession | null> {
    let response: Response;
    try {
      response = await fetchWithAuth("/api/v1/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    return refresh();
  }

  return {
    getSession: () => session,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    login,
    googleLogin,
    getGoogleClientId,
    demoLogin,
    getDemoAccounts,
    refresh,
    logout,
    logoutAll,
    fetchWithAuth,
    changePassword,
  };
}
