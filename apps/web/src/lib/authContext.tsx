"use client";

/**
 * Application auth context.
 *
 * Sessions come from the FastAPI backend through `authClient` (lib/auth.ts): the access
 * token stays in memory, the refresh token in an HttpOnly cookie. On load the provider tries a
 * silent refresh to restore the session, and it refreshes again shortly before expiry.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { ApiRole, AppUser, AuthContextType } from "@/types/auth";
import { ApiError, authClient, getRedirectPathForRole, toClientUser } from "@/lib/auth";
import type { AuthSession } from "@/lib/apiClient";

/** Refresh this long before the access token expires. */
const REFRESH_LEAD_MS = 60_000;
/** Key used by the removed mock auth; cleared once so stale data does not linger. */
const LEGACY_MOCK_STORAGE_KEY = "epu_mock_auth_session";

const missingProvider = async (): Promise<never> => {
  throw new Error("AuthProvider is missing");
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  isAuthenticated: false,
  isLoading: true,
  login: missingProvider,
  loginWithGoogle: missingProvider,
  loginAsDemo: missingProvider,
  logout: async () => {},
  logoutAll: async () => {},
  changePassword: missingProvider,
  authFetch: (path, init) => authClient.fetchWithAuth(path, init),
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applySession = useCallback((session: AuthSession | null) => {
    setUser(session ? toClientUser(session.user) : null);
  }, []);

  // Keep React state in sync with the auth client (refresh success, refresh failure, logout).
  useEffect(() => authClient.subscribe(applySession), [applySession]);

  // Proactive refresh shortly before the access token expires.
  useEffect(() => {
    const schedule = (session: AuthSession | null) => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
      if (!session) return;
      const delay = Math.max(session.expiresAt - Date.now() - REFRESH_LEAD_MS, 5_000);
      refreshTimer.current = setTimeout(() => {
        void authClient.refresh();
      }, delay);
    };
    const unsubscribe = authClient.subscribe(schedule);
    schedule(authClient.getSession());
    return () => {
      unsubscribe();
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    };
  }, []);

  // Restore the session on load via the refresh cookie.
  useEffect(() => {
    let cancelled = false;
    try {
      localStorage.removeItem(LEGACY_MOCK_STORAGE_KEY);
    } catch {
      // Ignore localStorage errors (private mode)
    }
    authClient
      .refresh()
      .then((session) => {
        if (!cancelled) applySession(session);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const adoptSession = useCallback(async (start: () => Promise<AuthSession>) => {
    const session = await start();
    const clientUser = toClientUser(session.user);
    if (!clientUser) {
      await authClient.logout();
      throw new ApiError(403, "unsupported_role", "Tài khoản không có quyền truy cập cổng này.");
    }
    setUser(clientUser);
    return clientUser;
  }, []);

  const login = useCallback(
    (email: string, password: string, rememberMe: boolean) =>
      adoptSession(() => authClient.login(email, password, rememberMe)),
    [adoptSession]
  );

  const loginWithGoogle = useCallback(
    (credential: string, rememberMe: boolean) =>
      adoptSession(() => authClient.googleLogin(credential, rememberMe)),
    [adoptSession]
  );

  const loginAsDemo = useCallback(
    (apiRole: ApiRole) => adoptSession(() => authClient.demoLogin(apiRole, true)),
    [adoptSession]
  );

  const logout = useCallback(async () => {
    setUser(null);
    await authClient.logout();
    router.push("/login");
  }, [router]);

  const logoutAll = useCallback(async () => {
    setUser(null);
    await authClient.logoutAll();
    router.push("/login");
  }, [router]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      applySession(await authClient.changePassword(currentPassword, newPassword));
    },
    [applySession]
  );

  const authFetch = useCallback(
    (path: string, init?: RequestInit) => authClient.fetchWithAuth(path, init),
    []
  );

  const contextValue: AuthContextType = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: user !== null,
      isLoading,
      login,
      loginWithGoogle,
      loginAsDemo,
      logout,
      logoutAll,
      changePassword,
      authFetch,
    }),
    [user, isLoading, login, loginWithGoogle, loginAsDemo, logout, logoutAll, changePassword, authFetch]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  return useContext(AuthContext);
}

export { getRedirectPathForRole };
