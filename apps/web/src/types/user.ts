export type UserRoleType = "student" | "officer" | "admin";

export type UserStatusType = "active" | "suspended" | "locked";

export interface UserActivity {
  id: string;
  action: string;
  timestamp: string;
  actor: string;
  details?: string;
}

export interface AdminUser {
  id: string;
  orderNumber: number;
  name: string;
  email: string;
  avatarColorClass?: string;
  code: string; // Mã định danh: SV20230001, CB0001, ADMIN01
  role: UserRoleType;
  roleLabel: string; // "Sinh viên" | "Cán bộ" | "Quản trị viên"
  department: string; // "Khoa Công nghệ thông tin", "Khoa Điện", "Phòng Đào tạo", v.v.
  status: UserStatusType;
  statusLabel: string; // "Đang hoạt động" | "Tạm khóa" | "Đã khóa"
  createdAt: string; // "12/09/2023"
  createdTime: string; // "08:24"
  phone?: string;
  dob?: string;
  gender?: "Nam" | "Nữ";
  className?: string; // Lớp: DCTT16A
  academicYear?: string; // Niên khóa: 2023 - 2027
  lastLogin?: string;
  permissionsCount?: number;
  activities?: UserActivity[];
}

export interface UserStats {
  totalUsers: number;
  totalGrowth: string;
  students: number;
  studentsGrowth: string;
  officers: number;
  officersGrowth: string;
  admins: number;
  adminsGrowth: string;
  lockedUsers: number;
  lockedUsersGrowth: string;
}

export interface UserFilterCriteria {
  query: string;
  role: string; // "all" | UserRoleType
  status: string; // "all" | UserStatusType
  department: string; // "all" | string
  dateRange?: {
    from?: string;
    to?: string;
  };
}

export interface CreateUserInput {
  name: string;
  email: string;
  code: string;
  role: UserRoleType;
  department: string;
  phone?: string;
  dob?: string;
  gender?: "Nam" | "Nữ";
  className?: string;
  academicYear?: string;
  status?: UserStatusType;
}

export interface UpdateUserInput extends Partial<CreateUserInput> {
  id: string;
}
