import type { AdminUser, UserStats, UserFilterCriteria, CreateUserInput, UpdateUserInput } from "@/types/user";
import { MOCK_USERS, MOCK_USER_STATS } from "@/data/userMockData";

class UserService {
  private users: AdminUser[] = [...MOCK_USERS];
  private stats: UserStats = { ...MOCK_USER_STATS };

  async getStats(): Promise<UserStats> {
    // Recalculate stats based on current user set
    const lockedCount = this.users.filter((u) => u.status === "locked").length;
    return {
      ...this.stats,
      lockedUsers: 8 + (lockedCount - 1), // maintain baseline with delta
    };
  }

  async getUsers(
    filter: UserFilterCriteria,
    page: number = 1,
    pageSize: number = 10,
    sortBy: "orderNumber" | "name" | "createdAt" = "orderNumber",
    sortOrder: "asc" | "desc" = "asc"
  ): Promise<{
    users: AdminUser[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    let filtered = [...this.users];

    // Filter by query (name, code, email, department)
    if (filter.query.trim()) {
      const q = filter.query.toLowerCase().trim();
      filtered = filtered.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.code.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q)
      );
    }

    // Filter by role
    if (filter.role && filter.role !== "all") {
      filtered = filtered.filter((u) => u.role === filter.role);
    }

    // Filter by status
    if (filter.status && filter.status !== "all") {
      filtered = filtered.filter((u) => u.status === filter.status);
    }

    // Filter by department
    if (filter.department && filter.department !== "all") {
      filtered = filtered.filter((u) => u.department === filter.department);
    }

    // Sorting
    filtered.sort((a, b) => {
      if (sortBy === "name") {
        return sortOrder === "asc"
          ? a.name.localeCompare(b.name, "vi")
          : b.name.localeCompare(a.name, "vi");
      }
      if (sortBy === "createdAt") {
        return sortOrder === "asc"
          ? a.createdAt.localeCompare(b.createdAt)
          : b.createdAt.localeCompare(a.createdAt);
      }
      // default: orderNumber
      return sortOrder === "asc"
        ? a.orderNumber - b.orderNumber
        : b.orderNumber - a.orderNumber;
    });

    // In demo mode, if there are no search filters applied and we are looking at total count,
    // we reflect the 1.248 displayed total for presentation accuracy
    const isUnfiltered =
      !filter.query &&
      filter.role === "all" &&
      filter.status === "all" &&
      filter.department === "all";

    const total = isUnfiltered ? 1248 : filtered.length;
    const totalPages = Math.ceil(total / pageSize);

    // Pagination slice
    const startIndex = (page - 1) * pageSize;
    let paginated = filtered.slice(startIndex, startIndex + pageSize);

    // If on page 1 and unfiltered, make sure we show the first 10
    if (isUnfiltered && page === 1) {
      paginated = this.users.slice(0, pageSize);
    }

    return {
      users: paginated,
      total,
      page,
      pageSize,
      totalPages,
    };
  }

  async getUserById(id: string): Promise<AdminUser | undefined> {
    return this.users.find((u) => u.id === id);
  }

  async createUser(input: CreateUserInput): Promise<AdminUser> {
    const nextOrder = this.users.length + 1;
    const roleLabels: Record<string, string> = {
      student: "Sinh viên",
      officer: "Cán bộ",
      admin: "Quản trị viên",
    };

    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()}`;
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    const assignedColor =
      "bg-[#F1F5F9] text-[#0F172A] dark:bg-slate-800 dark:text-slate-100";

    const newUser: AdminUser = {
      id: `usr-${Date.now().toString(36)}`,
      orderNumber: nextOrder,
      name: input.name.trim(),
      email: input.email.trim(),
      avatarColorClass: assignedColor,
      code: input.code.trim() || `EPU${Date.now().toString().slice(-6)}`,
      role: input.role,
      roleLabel: roleLabels[input.role] || "Sinh viên",
      department: input.department,
      status: input.status || "active",
      statusLabel:
        input.status === "locked"
          ? "Đã khóa"
          : input.status === "suspended"
          ? "Tạm khóa"
          : "Đang hoạt động",
      createdAt: dateStr,
      createdTime: timeStr,
      phone: input.phone,
      dob: input.dob,
      gender: input.gender,
      className: input.className,
      academicYear: input.academicYear,
      permissionsCount:
        input.role === "admin"
          ? 36
          : input.role === "officer"
          ? 24
          : 0,
      activities: [
        {
          id: `act-${Date.now()}`,
          action: "Tài khoản được tạo thủ công bởi Quản trị viên",
          timestamp: `${dateStr} ${timeStr}`,
          actor: "Demo Administrator",
          details: `Vai trò: ${roleLabels[input.role]}`,
        },
      ],
    };

    this.users.unshift(newUser);
    return newUser;
  }

  async updateUser(input: UpdateUserInput): Promise<AdminUser> {
    const index = this.users.findIndex((u) => u.id === input.id);
    if (index === -1) {
      throw new Error("Không tìm thấy người dùng");
    }

    const current = this.users[index];
    const roleLabels: Record<string, string> = {
      student: "Sinh viên",
      officer: "Cán bộ",
      admin: "Quản trị viên",
    };

    const updatedRole = input.role || current.role;
    const now = new Date();
    const timestampStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    const updated: AdminUser = {
      ...current,
      ...input,
      role: updatedRole,
      roleLabel: roleLabels[updatedRole] || current.roleLabel,
      permissionsCount:
        updatedRole === "student"
          ? 0
          : current.permissionsCount || (updatedRole === "admin" ? 36 : 24),
      activities: [
        {
          id: `act-${Date.now()}`,
          action: "Cập nhật thông tin tài khoản bởi Quản trị viên",
          timestamp: timestampStr,
          actor: "Demo Administrator",
          details: "Chỉnh sửa thông tin hồ sơ",
        },
        ...(current.activities || []),
      ],
    };

    this.users[index] = updated;
    return updated;
  }

  async toggleLock(id: string, reason?: string): Promise<AdminUser> {
    const user = this.users.find((u) => u.id === id);
    if (!user) {
      throw new Error("Không tìm thấy người dùng");
    }

    const isCurrentlyLocked = user.status === "locked";
    const newStatus = isCurrentlyLocked ? "active" : "locked";
    const newStatusLabel = isCurrentlyLocked ? "Đang hoạt động" : "Đã khóa";

    const now = new Date();
    const timestampStr = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()} ${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;

    user.status = newStatus;
    user.statusLabel = newStatusLabel;

    user.activities = [
      {
        id: `act-${Date.now()}`,
        action: isCurrentlyLocked
          ? "Mở khóa tài khoản truy cập hệ thống"
          : "Khóa tài khoản người dùng",
        timestamp: timestampStr,
        actor: "Demo Administrator",
        details: reason ? `Lý do: ${reason}` : undefined,
      },
      ...(user.activities || []),
    ];

    return user;
  }

  async deleteUser(id: string): Promise<boolean> {
    const index = this.users.findIndex((u) => u.id === id);
    if (index === -1) return false;
    this.users.splice(index, 1);
    return true;
  }
}

export const userService = new UserService();
