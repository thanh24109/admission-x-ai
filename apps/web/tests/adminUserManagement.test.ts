import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/apiClient.ts";
import {
  buildListQuery,
  importFileProblem,
  sortImportRows,
  formatGrowth,
  formatShare,
  toAdminUser,
  toCreatePayload,
  toRoleInfo,
  toUpdatePayload,
  toUserActivity,
  toUserList,
  toUserStats,
} from "../src/lib/adminUsers.ts";
import type { ApiAdminUser, ApiUserStats } from "../src/lib/adminUsers.ts";
import { createAdminUserService } from "../src/services/adminUserService.ts";
import { mergeDepartments } from "../src/data/departments.ts";
import type { UserFilterCriteria } from "../src/types/user.ts";

const API_USER: ApiAdminUser = {
  id: "u-1",
  email: "an.nguyen@epu.edu.vn",
  full_name: "Nguyễn Văn An",
  role: "STUDENT",
  role_name: "Sinh viên",
  status: "active",
  code: "SV20230001",
  phone: "0987 654 321",
  department: "Khoa Công nghệ thông tin",
  class_name: "DCTT16A",
  academic_year: "2023 - 2027",
  date_of_birth: "2003-05-12",
  gender: "male",
  must_change_password: true,
  last_login_at: null,
  // 01:24 UTC = 08:24 in Vietnam (UTC+7).
  created_at: "2023-09-12T01:24:00Z",
  updated_at: "2023-09-12T01:24:00Z",
};

const ALL: UserFilterCriteria = {
  query: "",
  role: "all",
  status: "all",
  department: "all",
  createdRange: "all",
};

function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fakeAuthFetch(handler: (path: string, init: RequestInit) => Response) {
  const calls: { path: string; init: RequestInit }[] = [];
  const authFetch = async (path: string, init: RequestInit = {}) => {
    calls.push({ path, init });
    return handler(path, init);
  };
  return { authFetch, calls };
}

describe("API → UI mapping", () => {
  it("maps a user with Vietnamese labels and Vietnam-time dates", () => {
    const user = toAdminUser(API_USER, 3);
    assert.equal(user.orderNumber, 3);
    assert.equal(user.name, "Nguyễn Văn An");
    assert.equal(user.role, "student");
    assert.equal(user.roleLabel, "Sinh viên");
    assert.equal(user.statusLabel, "Đang hoạt động");
    assert.equal(user.createdAt, "12/09/2023");
    assert.equal(user.createdTime, "08:24");
    assert.equal(user.dob, "12/05/2003");
    assert.equal(user.dobIso, "2003-05-12");
    assert.equal(user.gender, "Nam");
    assert.equal(user.mustChangePassword, true);
  });

  it("never invents values for missing fields", () => {
    const user = toAdminUser(
      {
        ...API_USER,
        role: "ACADEMIC_STAFF",
        status: "locked",
        phone: null,
        date_of_birth: null,
        gender: null,
        class_name: null,
        code: null,
        department: null,
      },
      1
    );
    assert.equal(user.role, "officer");
    assert.equal(user.statusLabel, "Đã khóa");
    assert.equal(user.phone, undefined);
    assert.equal(user.dob, undefined);
    assert.equal(user.gender, undefined);
    assert.equal(user.className, undefined);
    assert.equal(user.code, "");
    assert.equal(user.department, "");
  });

  it("numbers rows across pages", () => {
    const list = toUserList({
      items: [API_USER, { ...API_USER, id: "u-2" }],
      total: 12,
      page: 2,
      page_size: 10,
      total_pages: 2,
    });
    assert.deepEqual(
      list.users.map((u) => u.orderNumber),
      [11, 12]
    );
    assert.equal(list.totalPages, 2);
  });
});

describe("statistics", () => {
  const stats: ApiUserStats = {
    period_days: 30,
    total: { count: 1248, new_in_period: 138, growth_percent: 12.5 },
    by_role: {
      STUDENT: { count: 1112, new_in_period: 100, growth_percent: 9.9 },
      ACADEMIC_STAFF: { count: 86, new_in_period: 0, growth_percent: 0 },
      ADMIN: { count: 50, new_in_period: 50, growth_percent: null },
    },
    active: 1240,
    suspended: 3,
    locked: 5,
    locked_in_period: 2,
  };

  it("maps counts and formats growth in Vietnamese notation", () => {
    const ui = toUserStats(stats);
    assert.equal(ui.totalUsers, 1248);
    assert.equal(ui.totalGrowth, "+12,5%");
    assert.equal(ui.students, 1112);
    assert.equal(ui.officersGrowth, "0%");
    assert.equal(ui.adminsGrowth, null); // nothing to compare with
    assert.equal(ui.lockedUsers, 8); // locked + suspended
    assert.equal(ui.lockedInPeriod, 2);
  });

  it("computes shares without dividing by zero", () => {
    assert.equal(formatShare(1112, 1248), "89,1%");
    assert.equal(formatShare(0, 0), "0%");
    assert.equal(formatGrowth(-3.25), "-3,3%");
  });
});

describe("list query", () => {
  it("sends only active filters and maps UI vocabulary to the API", () => {
    const now = Date.UTC(2026, 9, 25, 0, 0, 0);
    const query = new URLSearchParams(
      buildListQuery({
        filter: {
          query: "  an ",
          role: "officer",
          status: "locked",
          department: "Khoa Điện",
          createdRange: "7d",
        },
        page: 2,
        pageSize: 20,
        sortBy: "name",
        sortOrder: "asc",
        now,
      })
    );
    assert.equal(query.get("q"), "an");
    assert.equal(query.get("role"), "ACADEMIC_STAFF");
    assert.equal(query.get("status"), "locked");
    assert.equal(query.get("department"), "Khoa Điện");
    assert.equal(query.get("created_from"), "2026-10-18T00:00:00.000Z");
    assert.equal(query.get("sort_by"), "full_name");
    assert.equal(query.get("page"), "2");
    assert.equal(query.get("page_size"), "20");
  });

  it("omits 'all' filters", () => {
    const query = new URLSearchParams(
      buildListQuery({ filter: ALL, page: 1, pageSize: 10, sortBy: "createdAt", sortOrder: "desc" })
    );
    assert.deepEqual([...query.keys()].sort(), ["page", "page_size", "sort_by", "sort_order"]);
    assert.equal(query.get("sort_by"), "created_at");
  });
});

describe("form payloads", () => {
  const input = {
    name: " Trần Thị B ",
    email: " b@epu.edu.vn ",
    code: "",
    role: "officer" as const,
    department: "Phòng Đào tạo",
    phone: "",
    dob: "1990-01-02",
    gender: "Nữ" as const,
    className: "DCTT16A",
    academicYear: "2023 - 2027",
  };

  it("create: trims, blanks become null, student-only fields dropped for staff", () => {
    assert.deepEqual(toCreatePayload(input), {
      email: "b@epu.edu.vn",
      full_name: "Trần Thị B",
      role: "ACADEMIC_STAFF",
      code: null,
      phone: null,
      department: "Phòng Đào tạo",
      class_name: null,
      academic_year: null,
      date_of_birth: "1990-01-02",
      gender: "female",
    });
    // The temporary password is never chosen on the client.
    assert.equal("password" in toCreatePayload(input), false);
  });

  it("update: sends only changed fields and never the role", () => {
    const original = toAdminUser(API_USER, 1);
    const unchanged = {
      name: original.name,
      email: original.email,
      code: original.code,
      role: "admin" as const,
      department: original.department,
      phone: original.phone,
      dob: original.dobIso,
      gender: original.gender,
      className: original.className,
      academicYear: original.academicYear,
    };
    assert.deepEqual(toUpdatePayload(unchanged, original), {});
    assert.deepEqual(
      toUpdatePayload({ ...unchanged, department: "Khoa Điện", phone: "" }, original),
      { department: "Khoa Điện", phone: null }
    );
  });
});

describe("roles and activity", () => {
  it("maps roles and skips unknown codes", () => {
    const role = toRoleInfo({
      code: "ACADEMIC_STAFF",
      name: "Cán bộ học vụ",
      description: null,
      is_system: true,
      user_count: 4,
      permissions: [{ code: "handovers:read", label: "Xử lý chuyển tiếp" }],
    });
    assert.equal(role?.role, "officer");
    assert.equal(role?.userCount, 4);
    assert.equal(
      toRoleInfo({ ...API_ROLE_BASE, code: "LECTURER" }),
      null
    );
  });

  it("describes activity entries in Vietnamese", () => {
    const base = {
      id: "a-1",
      actor_id: "admin",
      actor_name: "Quản trị viên",
      ip_address: null,
      created_at: "2026-10-24T01:15:00Z",
    };
    const role = toUserActivity({
      ...base,
      action: "role_changed",
      details: { from: "STUDENT", to: "ACADEMIC_STAFF" },
    });
    assert.equal(role.action, "Thay đổi vai trò");
    assert.equal(role.details, "Sinh viên → Cán bộ");
    assert.equal(role.timestamp, "24/10/2026 08:15");
    const updated = toUserActivity({
      ...base,
      action: "user_updated",
      details: { changes: { full_name: {}, department: {} } },
    });
    assert.equal(updated.details, "Thay đổi: Họ và tên, Đơn vị");
    const login = toUserActivity({
      ...base,
      actor_name: null,
      action: "login",
      details: { method: "password" },
      ip_address: "14.162.140.22",
    });
    assert.equal(login.actor, "Hệ thống");
    assert.equal(login.details, "Địa chỉ IP: 14.162.140.22");
    const locked = toUserActivity({ ...base, action: "user_locked", details: { reason: null } });
    assert.equal(locked.details, undefined);
  });
});

const API_ROLE_BASE = {
  code: "STUDENT",
  name: "Sinh viên",
  description: "",
  is_system: true,
  user_count: 0,
  permissions: [],
};

describe("adminUserService", () => {
  it("loads stats and list through authFetch", async () => {
    const { authFetch, calls } = fakeAuthFetch((path) =>
      path.startsWith("/api/v1/admin/users/stats")
        ? json(200, {
            period_days: 30,
            total: { count: 1, new_in_period: 1, growth_percent: null },
            by_role: {
              STUDENT: { count: 1, new_in_period: 1, growth_percent: null },
              ACADEMIC_STAFF: { count: 0, new_in_period: 0, growth_percent: null },
              ADMIN: { count: 0, new_in_period: 0, growth_percent: null },
            },
            active: 1,
            suspended: 0,
            locked: 0,
            locked_in_period: 0,
          })
        : json(200, { items: [API_USER], total: 1, page: 1, page_size: 10, total_pages: 1 })
    );
    const service = createAdminUserService(authFetch);
    assert.equal((await service.getStats()).totalUsers, 1);
    const list = await service.listUsers({
      filter: ALL,
      page: 1,
      pageSize: 10,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    assert.equal(list.users[0].email, API_USER.email);
    assert.match(calls[1].path, /^\/api\/v1\/admin\/users\?page=1&page_size=10/);
  });

  it("creates an account and returns the temporary password to hand over", async () => {
    const { authFetch, calls } = fakeAuthFetch(() =>
      json(201, { user: API_USER, temporary_password: "123456789" })
    );
    const result = await createAdminUserService(authFetch).createUser({
      name: "Nguyễn Văn An",
      email: "an.nguyen@epu.edu.vn",
      code: "SV20230001",
      role: "student",
      department: "Khoa Công nghệ thông tin",
    });
    assert.equal(result.temporaryPassword, "123456789");
    assert.equal(result.user.mustChangePassword, true);
    assert.equal(calls[0].init.method, "POST");
    assert.equal((calls[0].init.headers as Record<string, string>)["Content-Type"], "application/json");
    assert.equal(JSON.parse(String(calls[0].init.body)).role, "STUDENT");
  });

  it("skips the request when an edit changes nothing", async () => {
    const { authFetch, calls } = fakeAuthFetch(() => json(200, API_USER));
    const original = toAdminUser(API_USER, 1);
    const same = await createAdminUserService(authFetch).updateUser(original, {
      name: original.name,
      email: original.email,
      code: original.code,
      role: original.role,
      department: original.department,
      phone: original.phone,
      dob: original.dobIso,
      gender: original.gender,
      className: original.className,
      academicYear: original.academicYear,
    });
    assert.equal(same, original);
    assert.equal(calls.length, 0);
  });

  it("calls the role, lock, unlock, reset and activity endpoints", async () => {
    const { authFetch, calls } = fakeAuthFetch((path) => {
      if (path.endsWith("/reset-password")) {
        return json(200, { user: API_USER, temporary_password: "123456789" });
      }
      if (path.includes("/activities")) return json(200, []);
      return json(200, API_USER);
    });
    const service = createAdminUserService(authFetch);
    const user = toAdminUser(API_USER, 4);
    await service.changeRole(user, "admin");
    await service.lockUser(user, "  ");
    await service.unlockUser(user);
    const reset = await service.resetPassword(user);
    await service.getActivities(user.id, 20);
    assert.equal(reset.temporaryPassword, "123456789");
    assert.equal(reset.user.orderNumber, 4);
    assert.deepEqual(
      calls.map((c) => `${c.init.method ?? "GET"} ${c.path}`),
      [
        "PATCH /api/v1/admin/users/u-1/role",
        "POST /api/v1/admin/users/u-1/lock",
        "POST /api/v1/admin/users/u-1/unlock",
        "POST /api/v1/admin/users/u-1/reset-password",
        "GET /api/v1/admin/users/u-1/activities?limit=20",
      ]
    );
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), { role: "ADMIN" });
    assert.deepEqual(JSON.parse(String(calls[1].init.body)), { reason: null });
  });

  it("surfaces the backend's error code and Vietnamese message", async () => {
    const { authFetch } = fakeAuthFetch(() =>
      json(409, { detail: { code: "email_taken", message: "Email đã được sử dụng." } })
    );
    await assert.rejects(
      createAdminUserService(authFetch).deleteUser("u-1"),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 409 &&
        error.code === "email_taken" &&
        error.message === "Email đã được sử dụng."
    );
  });

  it("asks the backend for a free school address", async () => {
    const { authFetch, calls } = fakeAuthFetch(() => json(200, { email: "annv2@epu.edu.vn" }));
    const email = await createAdminUserService(authFetch).suggestEmail("Nguyễn Văn An");
    assert.equal(email, "annv2@epu.edu.vn");
    const url = new URL(calls[0].path, "http://x");
    assert.equal(url.pathname, "/api/v1/admin/users/email-suggestion");
    assert.equal(url.searchParams.get("full_name"), "Nguyễn Văn An");
  });

  it("uploads a student list as multipart and decodes the hand-over file", async () => {
    const row = {
      row: 2, full_name: "Nguyễn Văn An", code: "SV1", email: "annv@epu.edu.vn",
      email_generated: true, department: "", class_name: "D18", errors: [],
    };
    const body = { total: 2, valid: 1, invalid: 1, rows: [row, { ...row, row: 3, errors: ["Thiếu mã"] }] };
    const { authFetch, calls } = fakeAuthFetch((path) =>
      json(200, path.endsWith("/preview")
        ? body
        : { ...body, temporary_password: "123456789", accounts_file: btoa("PK\x03\xff") })
    );
    const service = createAdminUserService(authFetch);
    const file = new File(["x"], "sv.xlsx");
    const preview = await service.previewImport(file);
    assert.equal(preview.rows[0].emailGenerated, true);
    assert.deepEqual(sortImportRows(preview.rows).map((r) => r.row), [3, 2]);
    const result = await service.importStudents(file);
    assert.deepEqual([...new Uint8Array(await result.accountsFile.arrayBuffer())], [80, 75, 3, 255]);
    assert.deepEqual(calls.map((c) => c.path), [
      "/api/v1/admin/users/import/preview",
      "/api/v1/admin/users/import",
    ]);
    assert.ok(calls[0].init.body instanceof FormData);
    assert.equal(calls[0].init.headers, undefined);
  });

  it("refuses files that are not .xlsx before uploading", () => {
    assert.equal(importFileProblem({ name: "DS.XLSX", size: 10 }), null);
    assert.ok(importFileProblem({ name: "ds.csv", size: 10 }));
    assert.ok(importFileProblem({ name: "ds.xlsx", size: 6 * 1024 * 1024 }));
  });

  it("turns a network failure into a readable error", async () => {
    const service = createAdminUserService(async () => {
      throw new TypeError("Failed to fetch");
    });
    await assert.rejects(service.getStats(), (error: unknown) => {
      return error instanceof ApiError && error.code === "network_error";
    });
  });
});

describe("departments", () => {
  it("keeps the known units first and appends new ones once", () => {
    const merged = mergeDepartments(["Khoa Điện", "Phòng Mới", "Phòng Mới", ""]);
    assert.equal(merged[0], "Khoa Công nghệ thông tin");
    assert.equal(merged.filter((d) => d === "Khoa Điện").length, 1);
    assert.equal(merged.at(-1), "Phòng Mới");
    assert.equal(merged.filter((d) => d === "Phòng Mới").length, 1);
  });
});
