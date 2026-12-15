/**
 * UI types of the admin user management page (/admin/users).
 *
 * The API (apps/api/app/schemas/admin_users.py) uses STUDENT | ACADEMIC_STAFF |
 * STUDENT_AFFAIRS | IT_SUPPORT | ADMIN and
 * snake_case; the mapping lives in lib/adminUsers.ts.
 */
export type UserRoleType = "student" | "officer" | "student_affairs" | "it_support" | "admin";

export type UserStatusType = "active" | "suspended" | "locked";

export type UserGender = "Nam" | "Nữ" | "Khác";

export interface UserActivity {
  id: string;
  action: string;
  timestamp: string;
  actor: string;
  details?: string;
}

export interface AdminUser {
  id: string;
  /** Position in the current listing (page offset + index), for the "#" column. */
  orderNumber: number;
  name: string;
  email: string;
  code: string; // Mã định danh: SV20230001, CB0001, ADMIN01 ("" when not set)
  role: UserRoleType;
  roleLabel: string; // "Sinh viên" | "Cán bộ" | "Quản trị viên"
  department: string; // "" when not set
  status: UserStatusType;
  statusLabel: string; // "Đang hoạt động" | "Tạm khóa" | "Đã khóa"
  createdAt: string; // "12/09/2023"
  createdTime: string; // "08:24"
  /** Last change of the account (ISO); changes after every admin action or login. */
  updatedAtIso: string;
  phone?: string;
  dob?: string; // "12/05/2003"
  /** ISO date (yyyy-mm-dd) for <input type="date">. */
  dobIso?: string;
  gender?: UserGender;
  className?: string; // Lớp: DCTT16A
  academicYear?: string; // Niên khóa: 2023 - 2027
  lastLogin?: string;
  /** Still using the temporary password handed over by an administrator. */
  mustChangePassword: boolean;
}

export interface UserStats {
  periodDays: number;
  totalUsers: number;
  /** "+12,5%"; null when there were no accounts before the period. */
  totalGrowth: string | null;
  students: number;
  studentsGrowth: string | null;
  officers: number;
  officersGrowth: string | null;
  admins: number;
  adminsGrowth: string | null;
  /** Locked and suspended accounts. */
  lockedUsers: number;
  /** Lock actions during the period. */
  lockedInPeriod: number;
}

export type CreatedRange = "all" | "7d" | "30d" | "90d" | "365d";

export interface UserFilterCriteria {
  query: string;
  role: string; // "all" | UserRoleType
  status: string; // "all" | UserStatusType
  department: string; // "all" | string
  createdRange: CreatedRange;
}

export type UserSortField = "createdAt" | "name";

export interface CreateUserInput {
  name: string;
  email: string;
  code: string;
  role: UserRoleType;
  department: string;
  phone?: string;
  /** ISO date (yyyy-mm-dd). */
  dob?: string;
  gender?: UserGender;
  className?: string;
  academicYear?: string;
  /** @deprecated ignored: new accounts are active; lock/unlock has its own action. */
  status?: UserStatusType;
}

/** Result of creating an account or resetting its password. */
export interface TemporaryPasswordResult {
  user: AdminUser;
  temporaryPassword: string;
}

/** One line of an uploaded student list; `errors` is empty when the account can be created. */
export interface StudentImportRow {
  /** Row number in the Excel sheet. */
  row: number;
  name: string;
  code: string;
  email: string;
  emailGenerated: boolean;
  department: string;
  className: string;
  errors: string[];
}

export interface StudentImportPreview {
  total: number;
  valid: number;
  invalid: number;
  rows: StudentImportRow[];
}

/** `valid` accounts were created, the rows with errors were skipped. */
export interface StudentImportResult extends StudentImportPreview {
  temporaryPassword: string;
  /** .xlsx with the sign-in details, to hand over. */
  accountsFile: Blob;
}

export interface RolePermission {
  code: string;
  label: string;
}

export interface RoleInfo {
  role: UserRoleType;
  name: string;
  description: string;
  userCount: number;
  permissions: RolePermission[];
}
