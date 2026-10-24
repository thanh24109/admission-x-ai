import { Role, RoleUser, RoleAuditLog } from "@/types/role";
import { RolePermissionsState } from "@/types/permission";
import {
  MOCK_ROLES,
  INITIAL_ROLE_PERMISSIONS,
  MOCK_ROLE_USERS,
  MOCK_AUDIT_LOGS,
} from "@/data/roleMockData";

class RoleService {
  private roles: Role[] = [...MOCK_ROLES];
  private permissions: Record<string, RolePermissionsState> = {
    ...INITIAL_ROLE_PERMISSIONS,
  };
  private roleUsers: Record<string, RoleUser[]> = { ...MOCK_ROLE_USERS };
  private auditLogs: RoleAuditLog[] = [...MOCK_AUDIT_LOGS];

  async getRoles(): Promise<Role[]> {
    return [...this.roles];
  }

  async getRole(idOrCode: string): Promise<Role | undefined> {
    return this.roles.find((r) => r.id === idOrCode || r.code === idOrCode);
  }

  async createRole(data: {
    name: string;
    code: string;
    description: string;
    status: "active" | "inactive";
  }): Promise<Role> {
    const existing = this.roles.find(
      (r) => r.code.toLowerCase() === data.code.trim().toLowerCase()
    );
    if (existing) {
      throw new Error(`Mã vai trò "${data.code}" đã tồn tại trên hệ thống.`);
    }

    const newRole: Role = {
      id: `role-${Date.now()}`,
      code: data.code.trim().toLowerCase(),
      name: data.name.trim(),
      description: data.description.trim() || "Chưa có mô tả",
      userCount: 0,
      status: data.status,
      isSystem: false,
      iconType: "shield",
      colorClass: "blue",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.roles.unshift(newRole);
    this.permissions[newRole.code] = {
      "overview:view": true,
      "chat:view": true,
    };
    this.roleUsers[newRole.code] = [];

    // Log audit
    this.auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").substring(0, 19),
      actor: "Demo Administrator",
      actorRole: "admin",
      action: "Tạo vai trò",
      targetRole: newRole.code,
      targetRoleName: newRole.name,
      changedField: "Khởi tạo vai trò mới",
      previousValue: "—",
      newValue: `Tạo vai trò ${newRole.name} (${newRole.code})`,
    });

    return newRole;
  }

  async updateRole(
    id: string,
    data: { name: string; description: string; status: "active" | "inactive" }
  ): Promise<Role> {
    const roleIndex = this.roles.findIndex((r) => r.id === id);
    if (roleIndex === -1) {
      throw new Error("Không tìm thấy vai trò cần cập nhật");
    }

    const currentRole = this.roles[roleIndex];
    const updatedRole: Role = {
      ...currentRole,
      name: data.name.trim(),
      description: data.description.trim(),
      status: data.status,
      updatedAt: new Date().toISOString(),
    };

    this.roles[roleIndex] = updatedRole;

    // Log audit
    this.auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").substring(0, 19),
      actor: "Demo Administrator",
      actorRole: "admin",
      action: "Chỉnh sửa vai trò",
      targetRole: currentRole.code,
      targetRoleName: updatedRole.name,
      changedField: "Thông tin vai trò",
      previousValue: currentRole.name,
      newValue: `${updatedRole.name} - ${updatedRole.status}`,
    });

    return updatedRole;
  }

  async deleteRole(id: string): Promise<void> {
    const role = this.roles.find((r) => r.id === id);
    if (!role) {
      throw new Error("Không tìm thấy vai trò cần xóa");
    }
    if (role.isSystem) {
      throw new Error("Không thể xóa vai trò hệ thống mặc định");
    }
    if (role.userCount > 0) {
      throw new Error(
        `Không thể xóa vai trò đang có ${role.userCount} người dùng gán vào. Vui lòng chuyển vai trò trước.`
      );
    }

    this.roles = this.roles.filter((r) => r.id !== id);
    delete this.permissions[role.code];
    delete this.roleUsers[role.code];

    this.auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").substring(0, 19),
      actor: "Demo Administrator",
      actorRole: "admin",
      action: "Xóa vai trò",
      targetRole: role.code,
      targetRoleName: role.name,
      changedField: "Trạng thái",
      previousValue: "Đang tồn tại",
      newValue: "Đã xóa",
    });
  }

  async getRolePermissions(roleCode: string): Promise<RolePermissionsState> {
    return { ...(this.permissions[roleCode] || {}) };
  }

  async updateRolePermissions(
    roleCode: string,
    permissions: RolePermissionsState
  ): Promise<void> {
    const role = this.roles.find((r) => r.code === roleCode);
    if (!role) {
      throw new Error("Không tìm thấy vai trò");
    }

    this.permissions[roleCode] = { ...permissions };

    // Record audit
    this.auditLogs.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").substring(0, 19),
      actor: "Demo Administrator",
      actorRole: "admin",
      action: "Cập nhật ma trận phân quyền",
      targetRole: role.code,
      targetRoleName: role.name,
      changedField: "Quyền truy cập",
      previousValue: "Cấu hình cũ",
      newValue: "Cấu hình mới",
    });
  }

  async getRoleUsers(roleCode: string): Promise<RoleUser[]> {
    return [...(this.roleUsers[roleCode] || [])];
  }

  async getAuditLogs(roleCode?: string): Promise<RoleAuditLog[]> {
    if (roleCode) {
      return this.auditLogs.filter((log) => log.targetRole === roleCode);
    }
    return [...this.auditLogs];
  }
}

export const roleService = new RoleService();
