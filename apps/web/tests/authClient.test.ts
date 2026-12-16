import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError, createAuthClient, NETWORK_ERROR_MESSAGE } from "../src/lib/apiClient.ts";
import type { AuthSession } from "../src/lib/apiClient.ts";
import {
  getRedirectPathForRole,
  safeNextPath,
  toClientRole,
  toClientUser,
} from "../src/lib/authRoles.ts";

const BASE = "http://api.test";

interface Call {
  url: string;
  init: RequestInit;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function tokenBody(token: string, role = "STUDENT") {
  return {
    access_token: token,
    token_type: "bearer",
    expires_in: 900,
    user: { id: "u-1", email: "sv@dev.epu.local", full_name: "Sinh viên", role, status: "active" },
  };
}

/** Fake fetch routed by path; handlers may be async to simulate latency. */
function fakeFetch(routes: Record<string, (call: Call) => Response | Promise<Response>>) {
  const calls: Call[] = [];
  const impl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const call = { url, init };
    calls.push(call);
    const path = url.slice(BASE.length);
    const handler = routes[path];
    if (!handler) throw new Error(`unexpected request ${path}`);
    return handler(call);
  }) as typeof fetch;
  return { impl, calls };
}

const authHeader = (call: Call) => new Headers(call.init.headers).get("Authorization");

describe("auth client", () => {
  it("login keeps the access token in memory and sends cookies", async () => {
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("access-1")),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl, now: () => 1_000 });
    const session = await client.login("sv@dev.epu.local", "secret-123", true);

    assert.equal(session.accessToken, "access-1");
    assert.equal(session.expiresAt, 1_000 + 900_000);
    assert.equal(client.getSession()?.user.role, "STUDENT");
    assert.equal(calls[0].init.credentials, "include");
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
      email: "sv@dev.epu.local",
      password: "secret-123",
      rememberMe: true,
    });
  });

  it("google login sends the credential and opens a session", async () => {
    let clientId: string | null = "abc.apps.googleusercontent.com";
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/google": (call) =>
        call.init.method === "POST"
          ? json(200, tokenBody("access-g"))
          : json(200, { client_id: clientId }),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    assert.equal(await client.getGoogleClientId(), "abc.apps.googleusercontent.com");
    clientId = null;
    assert.equal(await client.getGoogleClientId(), null);
    const session = await client.googleLogin("id-token", false);
    assert.equal(session.accessToken, "access-g");
    assert.equal(calls[2].init.credentials, "include");
    assert.deepEqual(JSON.parse(String(calls[2].init.body)), {
      credential: "id-token",
      rememberMe: false,
    });
  });

  it("login surfaces the backend error message", async () => {
    const { impl } = fakeFetch({
      "/api/v1/auth/login": () =>
        json(401, {
          detail: { code: "invalid_credentials", message: "Email hoặc mật khẩu không đúng." },
        }),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await assert.rejects(client.login("a@b.vn", "x", true), (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 401);
      assert.equal(err.code, "invalid_credentials");
      assert.equal(err.message, "Email hoặc mật khẩu không đúng.");
      return true;
    });
    assert.equal(client.getSession(), null);
  });

  it("login maps network failures to a friendly message", async () => {
    const impl = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await assert.rejects(client.login("a@b.vn", "x", true), { message: NETWORK_ERROR_MESSAGE });
  });

  it("fetchWithAuth attaches the bearer token", async () => {
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("access-1")),
      "/api/v1/chat": () => json(200, { answer: "ok" }),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    const response = await client.fetchWithAuth("/api/v1/chat", { method: "POST" });
    assert.equal(response.status, 200);
    assert.equal(authHeader(calls[1]), "Bearer access-1");
  });

  it("guests call the API without an Authorization header and never refresh", async () => {
    const { impl, calls } = fakeFetch({ "/api/v1/chat": () => json(401, {}) });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    const response = await client.fetchWithAuth("/api/v1/chat");
    assert.equal(response.status, 401);
    assert.equal(authHeader(calls[0]), null);
    assert.equal(calls.length, 1);
  });

  it("on 401 it refreshes once and retries with the new token", async () => {
    let chatCalls = 0;
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("old")),
      "/api/v1/auth/refresh": () => json(200, tokenBody("new")),
      "/api/v1/auth/me": () => (++chatCalls === 1 ? json(401, {}) : json(200, { ok: true })),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    const response = await client.fetchWithAuth("/api/v1/auth/me");
    assert.equal(response.status, 200);
    const meCalls = calls.filter((c) => c.url.endsWith("/me"));
    assert.deepEqual(meCalls.map(authHeader), ["Bearer old", "Bearer new"]);
    assert.equal(calls.filter((c) => c.url.endsWith("/refresh"))[0].init.credentials, "include");
  });

  it("concurrent 401s share a single refresh", async () => {
    let refreshes = 0;
    const { impl } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("old")),
      "/api/v1/auth/refresh": async () => {
        refreshes++;
        await new Promise((r) => setTimeout(r, 20));
        return json(200, tokenBody("new"));
      },
      "/api/v1/data": (call) => (authHeader(call) === "Bearer new" ? json(200, {}) : json(401, {})),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.fetchWithAuth("/api/v1/data"))
    );
    assert.deepEqual(
      results.map((r) => r.status),
      [200, 200, 200, 200, 200]
    );
    assert.equal(refreshes, 1);
  });

  it("a refresh race (409) is retried once", async () => {
    let attempts = 0;
    const { impl } = fakeFetch({
      "/api/v1/auth/refresh": () =>
        ++attempts === 1
          ? json(409, { detail: { code: "refresh_race", message: "retry" } })
          : json(200, tokenBody("after-race")),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl, raceRetryDelayMs: 1 });
    const session = await client.refresh();
    assert.equal(session?.accessToken, "after-race");
    assert.equal(attempts, 2);
  });

  it("a failed refresh signs the user out and notifies subscribers", async () => {
    const { impl } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("old")),
      "/api/v1/auth/refresh": () => json(401, { detail: { code: "invalid_refresh_token" } }),
      "/api/v1/data": () => json(401, {}),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    const seen: (AuthSession | null)[] = [];
    client.subscribe((s) => seen.push(s));

    const response = await client.fetchWithAuth("/api/v1/data");
    assert.equal(response.status, 401);
    assert.equal(client.getSession(), null);
    assert.deepEqual(seen, [null]);
  });

  it("refreshes proactively when the token is about to expire", async () => {
    let clock = 0;
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("old")),
      "/api/v1/auth/refresh": () => json(200, tokenBody("fresh")),
      "/api/v1/data": () => json(200, {}),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl, now: () => clock });
    await client.login("a@b.vn", "x", true);
    clock = 900_000 - 10_000; // 10 s before expiry
    await client.fetchWithAuth("/api/v1/data");
    assert.equal(authHeader(calls[calls.length - 1]), "Bearer fresh");
  });

  it("logout clears the session even if the request fails", async () => {
    const impl = (async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/login")) return json(200, tokenBody("t"));
      throw new TypeError("offline");
    }) as typeof fetch;
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    await client.logout();
    assert.equal(client.getSession(), null);
  });

  it("demoLogin posts only the role (no password) and stores the session", async () => {
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/demo-login": () => json(200, tokenBody("demo-access", "ACADEMIC_STAFF")),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    const session = await client.demoLogin("ACADEMIC_STAFF", true);
    assert.equal(session.user.role, "ACADEMIC_STAFF");
    assert.equal(client.getSession()?.accessToken, "demo-access");
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
      role: "ACADEMIC_STAFF",
      rememberMe: true,
    });
    assert.equal(calls[0].init.credentials, "include");
  });

  it("getDemoAccounts returns [] when the feature is off or the API is down", async () => {
    const off = createAuthClient({
      baseUrl: BASE,
      fetchImpl: fakeFetch({ "/api/v1/auth/demo-accounts": () => json(404, {}) }).impl,
    });
    assert.deepEqual(await off.getDemoAccounts(), []);

    const down = createAuthClient({
      baseUrl: BASE,
      fetchImpl: (async () => {
        throw new TypeError("offline");
      }) as typeof fetch,
    });
    assert.deepEqual(await down.getDemoAccounts(), []);

    const accounts = [{ role: "ADMIN", email: "admin@dev.epu.local" }];
    const on = createAuthClient({
      baseUrl: BASE,
      fetchImpl: fakeFetch({ "/api/v1/auth/demo-accounts": () => json(200, accounts) }).impl,
    });
    assert.deepEqual(await on.getDemoAccounts(), accounts);
  });

  it("logoutAll calls the API with the bearer token and clears the session", async () => {
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("t")),
      "/api/v1/auth/logout-all": () => new Response(null, { status: 204 }),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    await client.logoutAll();
    assert.equal(authHeader(calls[1]), "Bearer t");
    assert.equal(client.getSession(), null);
  });

  it("changePassword posts both passwords, then refreshes the user", async () => {
    const temporary = tokenBody("t");
    const { impl, calls } = fakeFetch({
      "/api/v1/auth/login": () =>
        json(200, { ...temporary, user: { ...temporary.user, must_change_password: true } }),
      "/api/v1/auth/change-password": () => new Response(null, { status: 204 }),
      "/api/v1/auth/refresh": () => json(200, tokenBody("t2")),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "123456789", true);
    assert.equal(client.getSession()?.user.must_change_password, true);

    const session = await client.changePassword("123456789", "my-own-pass");
    assert.equal(authHeader(calls[1]), "Bearer t");
    assert.deepEqual(JSON.parse(String(calls[1].init.body)), {
      current_password: "123456789",
      new_password: "my-own-pass",
    });
    assert.equal(session?.accessToken, "t2");
    assert.equal(session?.user.must_change_password, undefined);
  });

  it("changePassword surfaces the backend error and keeps the session", async () => {
    const { impl } = fakeFetch({
      "/api/v1/auth/login": () => json(200, tokenBody("t")),
      "/api/v1/auth/change-password": () =>
        json(400, {
          detail: { code: "invalid_current_password", message: "Mật khẩu hiện tại không đúng." },
        }),
    });
    const client = createAuthClient({ baseUrl: BASE, fetchImpl: impl });
    await client.login("a@b.vn", "x", true);
    await assert.rejects(
      client.changePassword("wrong", "my-own-pass"),
      (err: unknown) => err instanceof ApiError && err.code === "invalid_current_password"
    );
    assert.equal(client.getSession()?.accessToken, "t");
  });
});

describe("auth roles", () => {
  it("maps backend roles onto UI roles and home paths", () => {
    assert.equal(toClientRole("STUDENT"), "CANDIDATE");
    assert.equal(toClientRole("ACADEMIC_STAFF"), "ACADEMIC_STAFF");
    assert.equal(toClientRole("ADMIN"), "ADMIN");
    assert.equal(toClientRole("LECTURER"), null);
    assert.equal(getRedirectPathForRole("ADMIN"), "/admin");
    assert.equal(getRedirectPathForRole("ACADEMIC_STAFF"), "/staff/dashboard");
    assert.equal(getRedirectPathForRole("CANDIDATE"), "/candidate");
  });

  it("converts API users and rejects unknown roles", () => {
    const user = toClientUser(tokenBody("t", "ACADEMIC_STAFF").user);
    assert.equal(user?.role, "ACADEMIC_STAFF");
    assert.equal(user?.name, "Sinh viên");
    assert.equal(user?.mustChangePassword, false);
    const temporary = toClientUser({ ...tokenBody("t").user, must_change_password: true });
    assert.equal(temporary?.mustChangePassword, true);
    assert.equal(toClientUser({ ...tokenBody("t").user, role: "GUEST" }), null);
  });

  it("only accepts safe same-origin next paths", () => {
    assert.equal(safeNextPath("/admin/users"), "/admin/users");
    assert.equal(safeNextPath("/staff/dashboard?tab=1"), "/staff/dashboard?tab=1");
    for (const bad of [
      null,
      "",
      "admin",
      "//evil.example",
      "https://evil.example",
      "/\\evil.example",
      "/login?next=/admin",
    ]) {
      assert.equal(safeNextPath(bad), null, String(bad));
    }
  });
});
