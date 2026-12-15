/**
 * Mapping between the admin user API (/api/v1/admin/*) and the /admin/users UI.
 *
 * API contract: apps/api/app/schemas/admin_users.py, docs/admin-users/01-audit.md.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import type {
  AdminUser,
  CreateUserInput,
  CreatedRange,
  RoleInfo,
  UserActivity,
  UserFilterCriteria,
  UserGender,
  UserRoleType,
  UserSortField,
  UserStats,
  UserStatusType,
  StudentImportPreview,
  StudentImportResult,
  StudentImportRow,
} from "../types/user.ts";

// --- API shapes -------------------------------------------------------------------------------

export type ApiRoleCode = "STUDENT" | "ACADEMIC_STAFF" | "STUDENT_AFFAIRS" | "IT_SUPPORT" | "ADMIN";
export type ApiGender = "male" | "female" | "other";

export interface ApiAdminUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  role_name: string;
  status: string;
  code: string | null;
  phone: string | null;
  department: string | null;
  class_name: string | null;
  academic_year: string | null;
  date_of_birth: string | null;
  gender: string | null;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiAdminUserPage {
  items: ApiAdminUser[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiCountStat {
  count: number;
  new_in_period: number;
  growth_percent: number | null;
}

export interface ApiUserStats {
  period_days: number;
  total: ApiCountStat;
  by_role: Record<ApiRoleCode, ApiCountStat>;
  active: number;
  suspended: number;
  locked: number;
  locked_in_period: number;
}

export interface ApiActivity {
  id: string;
  action: string;
  actor_id: string | null;
  actor_name: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface ApiRole {
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
  user_count: number;
  permissions: { code: string; label: string }[];
}

// --- vocabularies -----------------------------------------------------------------------------

const ROLE_TO_API: Record<UserRoleType, ApiRoleCode> = {
  student: "STUDENT",
  officer: "ACADEMIC_STAFF",
  student_affairs: "STUDENT_AFFAIRS",
  it_support: "IT_SUPPORT",
  admin: "ADMIN",
};

export const ROLE_LABELS: Record<UserRoleType, string> = {
  student: "Sinh viên",
  officer: "Cán bộ",
  student_affairs: "Công tác sinh viên",
  it_support: "Trung tâm CNTT",
  admin: "Quản trị viên",
};

export const STATUS_LABELS: Record<UserStatusType, string> = {
  active: "Đang hoạt động",
  suspended: "Tạm khóa",
  locked: "Đã khóa",
};

const GENDER_TO_API: Record<UserGender, ApiGender> = { Nam: "male", Nữ: "female", Khác: "other" };

const FIELD_LABELS: Record<string, string> = {
  email: "Email",
  full_name: "Họ và tên",
  code: "Mã định danh",
  phone: "Số điện thoại",
  department: "Đơn vị",
  class_name: "Lớp",
  academic_year: "Niên khóa",
  date_of_birth: "Ngày sinh",
  gender: "Giới tính",
};

export function toApiRole(role: UserRoleType): ApiRoleCode {
  return ROLE_TO_API[role];
}

export function fromApiRole(code: string): UserRoleType | null {
  const match = (Object.keys(ROLE_TO_API) as UserRoleType[]).find((r) => ROLE_TO_API[r] === code);
  return match ?? null;
}

export function toApiGender(gender: UserGender | undefined): ApiGender | null {
  return gender ? GENDER_TO_API[gender] : null;
}

export function fromApiGender(gender: string | null): UserGender | undefined {
  const match = (Object.keys(GENDER_TO_API) as UserGender[]).find(
    (g) => GENDER_TO_API[g] === gender
  );
  return match;
}

function toStatus(status: string): UserStatusType {
  return status === "locked" || status === "suspended" ? status : "active";
}

// --- dates (shown in Vietnam time, whatever the browser's zone) -------------------------------

const TIME_ZONE = "Asia/Ho_Chi_Minh";

function dateParts(iso: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

export function formatDate(iso: string): string {
  const p = dateParts(iso);
  return `${p.day}/${p.month}/${p.year}`;
}

export function formatTime(iso: string): string {
  const p = dateParts(iso);
  return `${p.hour}:${p.minute}`;
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} ${formatTime(iso)}`;
}

/** "2005-03-14" → "14/03/2005" (calendar date, no time zone involved). */
export function formatIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

// --- users ------------------------------------------------------------------------------------

export function toAdminUser(api: ApiAdminUser, orderNumber: number): AdminUser {
  const role = fromApiRole(api.role) ?? "student";
  const status = toStatus(api.status);
  return {
    id: api.id,
    orderNumber,
    name: api.full_name || api.email,
    email: api.email,
    code: api.code ?? "",
    role,
    roleLabel: ROLE_LABELS[role],
    department: api.department ?? "",
    status,
    statusLabel: STATUS_LABELS[status],
    createdAt: formatDate(api.created_at),
    createdTime: formatTime(api.created_at),
    updatedAtIso: api.updated_at,
    phone: api.phone ?? undefined,
    dob: api.date_of_birth ? formatIsoDate(api.date_of_birth) : undefined,
    dobIso: api.date_of_birth ?? undefined,
    gender: fromApiGender(api.gender),
    className: api.class_name ?? undefined,
    academicYear: api.academic_year ?? undefined,
    lastLogin: api.last_login_at ? formatDateTime(api.last_login_at) : undefined,
    mustChangePassword: api.must_change_password,
  };
}

export interface UserListResult {
  users: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function toUserList(page: ApiAdminUserPage): UserListResult {
  const offset = (page.page - 1) * page.page_size;
  return {
    users: page.items.map((item, index) => toAdminUser(item, offset + index + 1)),
    total: page.total,
    page: page.page,
    pageSize: page.page_size,
    totalPages: page.total_pages,
  };
}

const RANGE_DAYS: Record<Exclude<CreatedRange, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "365d": 365,
};

export const CREATED_RANGE_LABELS: Record<CreatedRange, string> = {
  all: "Thời gian tạo",
  "7d": "7 ngày qua",
  "30d": "30 ngày qua",
  "90d": "90 ngày qua",
  "365d": "12 tháng qua",
};

export interface ListParams {
  filter: UserFilterCriteria;
  page: number;
  pageSize: number;
  sortBy: UserSortField;
  sortOrder: "asc" | "desc";
  /** Epoch milliseconds; injectable for tests. */
  now?: number;
}

export function buildListQuery(params: ListParams): string {
  const { filter } = params;
  const query = new URLSearchParams({
    page: String(params.page),
    page_size: String(params.pageSize),
    sort_by: params.sortBy === "name" ? "full_name" : "created_at",
    sort_order: params.sortOrder,
  });
  const q = filter.query.trim();
  if (q) query.set("q", q);
  const role = ROLE_TO_API[filter.role as UserRoleType];
  if (role) query.set("role", role);
  if (filter.status !== "all") query.set("status", filter.status);
  if (filter.department !== "all") query.set("department", filter.department);
  if (filter.createdRange !== "all") {
    const days = RANGE_DAYS[filter.createdRange];
    const from = new Date((params.now ?? Date.now()) - days * 24 * 60 * 60 * 1000);
    query.set("created_from", from.toISOString());
  }
  return query.toString();
}

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Body of POST /admin/users. Class and academic year only apply to students. */
export function toCreatePayload(input: CreateUserInput): Record<string, unknown> {
  const isStudent = input.role === "student";
  return {
    email: input.email.trim(),
    full_name: input.name.trim(),
    role: toApiRole(input.role),
    code: blankToNull(input.code),
    phone: blankToNull(input.phone),
    department: blankToNull(input.department),
    class_name: isStudent ? blankToNull(input.className) : null,
    academic_year: isStudent ? blankToNull(input.academicYear) : null,
    date_of_birth: blankToNull(input.dob),
    gender: toApiGender(input.gender),
  };
}

/** Body of PATCH /admin/users/{id}: only the fields that differ from `original`. */
export function toUpdatePayload(
  input: CreateUserInput,
  original: AdminUser
): Record<string, unknown> {
  const next = toCreatePayload({ ...input, role: original.role });
  const before = toCreatePayload({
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
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(next)) {
    if (key !== "role" && value !== before[key]) changes[key] = value;
  }
  return changes;
}

// --- statistics -------------------------------------------------------------------------------

const percentFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/** 12.5 → "+12,5%", 0 → "0%", null → null (nothing to compare with). */
export function formatGrowth(percent: number | null): string | null {
  if (percent === null) return null;
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percentFormat.format(percent)}%`;
}

/** Share of `part` in `total` as "89,1%" (0 when total is 0). */
export function formatShare(part: number, total: number): string {
  return `${percentFormat.format(total > 0 ? (part / total) * 100 : 0)}%`;
}

export function toUserStats(api: ApiUserStats): UserStats {
  return {
    periodDays: api.period_days,
    totalUsers: api.total.count,
    totalGrowth: formatGrowth(api.total.growth_percent),
    students: api.by_role.STUDENT.count,
    studentsGrowth: formatGrowth(api.by_role.STUDENT.growth_percent),
    officers: api.by_role.ACADEMIC_STAFF.count,
    officersGrowth: formatGrowth(api.by_role.ACADEMIC_STAFF.growth_percent),
    admins: api.by_role.ADMIN.count,
    adminsGrowth: formatGrowth(api.by_role.ADMIN.growth_percent),
    lockedUsers: api.locked + api.suspended,
    lockedInPeriod: api.locked_in_period,
  };
}

// --- roles & activity -------------------------------------------------------------------------

export function toRoleInfo(api: ApiRole): RoleInfo | null {
  const role = fromApiRole(api.code);
  if (!role) return null;
  return {
    role,
    name: api.name,
    description: api.description ?? "",
    userCount: api.user_count,
    permissions: api.permissions,
  };
}

const ACTIVITY_LABELS: Record<string, string> = {
  user_created: "Tài khoản được tạo bởi quản trị viên",
  user_updated: "Cập nhật thông tin tài khoản",
  role_changed: "Thay đổi vai trò",
  user_locked: "Khóa tài khoản",
  user_unlocked: "Mở khóa tài khoản",
  user_deleted: "Xóa tài khoản",
  password_reset: "Đặt lại mật khẩu tạm",
  password_changed: "Người dùng đổi mật khẩu",
  login: "Đăng nhập hệ thống",
};

function roleLabelOf(code: unknown): string {
  const role = typeof code === "string" ? fromApiRole(code) : null;
  return role ? ROLE_LABELS[role] : String(code ?? "");
}

function activityDetails(api: ApiActivity): string | undefined {
  const d = api.details ?? {};
  switch (api.action) {
    case "user_created":
      return `Vai trò: ${roleLabelOf(d.role)}`;
    case "user_updated": {
      const fields = Object.keys((d.changes as Record<string, unknown>) ?? {});
      return fields.length
        ? `Thay đổi: ${fields.map((f) => FIELD_LABELS[f] ?? f).join(", ")}`
        : undefined;
    }
    case "role_changed":
      return `${roleLabelOf(d.from)} → ${roleLabelOf(d.to)}`;
    case "user_locked":
      return typeof d.reason === "string" && d.reason ? `Lý do: ${d.reason}` : undefined;
    case "login":
      return api.ip_address ? `Địa chỉ IP: ${api.ip_address}` : undefined;
    default:
      return undefined;
  }
}

export function toUserActivity(api: ApiActivity): UserActivity {
  return {
    id: api.id,
    action: ACTIVITY_LABELS[api.action] ?? api.action,
    timestamp: formatDateTime(api.created_at),
    actor: api.actor_name ?? "Hệ thống",
    details: activityDetails(api),
  };
}

// --- student import (Excel) ---

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export interface ApiImportPreview {
  total: number;
  valid: number;
  invalid: number;
  rows: {
    row: number;
    full_name: string;
    code: string;
    email: string;
    email_generated: boolean;
    department: string;
    class_name: string;
    errors: string[];
  }[];
}

export interface ApiImportResult extends ApiImportPreview {
  temporary_password: string;
  /** Base64 .xlsx. */
  accounts_file: string;
}

/** Reason a chosen file cannot be uploaded, or null. The server checks the content. */
export function importFileProblem(file: { name: string; size: number }): string | null {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return "Chỉ nhận file Excel .xlsx. Nếu file là .xls hoặc .csv, hãy mở bằng Excel và lưu lại dạng .xlsx.";
  }
  if (file.size > MAX_IMPORT_BYTES) return "File vượt quá 5 MB.";
  return null;
}

export function toImportPreview(api: ApiImportPreview): StudentImportPreview {
  return {
    total: api.total,
    valid: api.valid,
    invalid: api.invalid,
    rows: api.rows.map((row) => ({
      row: row.row,
      name: row.full_name,
      code: row.code,
      email: row.email,
      emailGenerated: row.email_generated,
      department: row.department,
      className: row.class_name,
      errors: row.errors,
    })),
  };
}

export function toImportResult(api: ApiImportResult): StudentImportResult {
  const bytes = Uint8Array.from(atob(api.accounts_file), (char) => char.charCodeAt(0));
  return {
    ...toImportPreview(api),
    temporaryPassword: api.temporary_password,
    accountsFile: new Blob([bytes], { type: XLSX_TYPE }),
  };
}

/** Rows with errors first, each group in sheet order. */
export function sortImportRows(rows: StudentImportRow[]): StudentImportRow[] {
  return [...rows].sort(
    (a, b) => Number(b.errors.length > 0) - Number(a.errors.length > 0) || a.row - b.row
  );
}
