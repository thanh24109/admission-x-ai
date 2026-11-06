import { Role, RoleUser, RoleAuditLog } from "@/types/role";
import { PermissionGroup, RolePermissionsState } from "@/types/permission";

export const MOCK_ROLES: Role[] = [
  {
    id: "role-1",
    code: "admin",
    name: "Quản trị viên",
    description: "Toàn quyền quản trị hệ thống",
    userCount: 12,
    status: "active",
    isSystem: true,
    iconType: "shield",
    colorClass: "purple",
    createdAt: "2026-01-10T08:00:00Z",
    updatedAt: "2026-10-24T09:15:00Z",
  },
  {
    id: "role-2",
    code: "academic_officer",
    name: "Cán bộ đào tạo",
    description: "Quản lý học vụ, tài liệu, nội dung",
    userCount: 45,
    status: "active",
    isSystem: false,
    iconType: "users",
    colorClass: "blue",
    createdAt: "2026-01-15T09:30:00Z",
    updatedAt: "2026-10-23T16:30:00Z",
  },
  {
    id: "role-3",
    code: "lecturer",
    name: "Giảng viên",
    description: "Truy cập tài liệu, hỗ trợ tư vấn sinh viên",
    userCount: 86,
    status: "active",
    isSystem: false,
    iconType: "graduation_cap",
    colorClass: "green",
    createdAt: "2026-02-01T10:00:00Z",
    updatedAt: "2026-10-20T11:20:00Z",
  },
  {
    id: "role-4",
    code: "student",
    name: "Sinh viên",
    description: "Hỏi đáp tài liệu học vụ",
    userCount: 1112,
    status: "active",
    isSystem: false,
    iconType: "user_round",
    colorClass: "cyan",
    createdAt: "2026-02-10T14:20:00Z",
    updatedAt: "2026-10-18T08:45:00Z",
  },
  {
    id: "role-5",
    code: "guest",
    name: "Khách",
    description: "Truy cập giới hạn",
    userCount: 0,
    status: "inactive",
    isSystem: false,
    iconType: "user",
    colorClass: "orange",
    createdAt: "2026-03-01T16:00:00Z",
    updatedAt: "2026-10-15T17:10:00Z",
  },
];

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: "overview",
    code: "overview",
    name: "Tổng quan",
    iconName: "Home",
    description: "Xem bảng điều khiển tổng quan và báo cáo nhanh",
    supportedActions: { view: true, create: true, edit: true, delete: true },
  },
  {
    id: "chat",
    code: "chat",
    name: "Chat AI học vụ",
    iconName: "BotMessageSquare",
    description: "Sử dụng và tương tác với chatbot RAG học vụ EPU",
    supportedActions: { view: true, create: true, edit: true, delete: true },
  },
  {
    id: "rag",
    code: "rag",
    name: "Kho tri thức RAG",
    iconName: "Database",
    description: "Quản lý tài liệu học vụ, vector embeddings và indexing",
    supportedActions: { view: true, create: true, edit: true, delete: true },
    children: [
      {
        id: "rag.view_sources",
        code: "rag.view_sources",
        name: "Xem nguồn tri thức & tài liệu",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "rag.upload",
        code: "rag.upload",
        name: "Tải lên tài liệu học vụ mới",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "rag.approve",
        code: "rag.approve",
        name: "Kiểm duyệt & phê duyệt tài liệu",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "rag.indexing",
        code: "rag.indexing",
        name: "Đồng bộ & Indexing vector",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "rag.delete",
        code: "rag.delete",
        name: "Xóa tài liệu khỏi kho tri thức",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
    ],
  },
  {
    id: "cms",
    code: "cms",
    name: "Quản lý nội dung CMS",
    iconName: "BookOpen",
    description: "Soạn thảo, quản lý bài viết thông báo và quy chế",
    supportedActions: { view: true, create: true, edit: true, delete: true },
    children: [
      {
        id: "cms.view_posts",
        code: "cms.view_posts",
        name: "Xem danh sách bài viết & quy chế",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "cms.create_posts",
        code: "cms.create_posts",
        name: "Tạo mới bài viết & thông báo",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "cms.edit_posts",
        code: "cms.edit_posts",
        name: "Chỉnh sửa bài viết & tài liệu đính kèm",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "cms.delete_posts",
        code: "cms.delete_posts",
        name: "Xóa hoặc lưu trữ bài viết",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
    ],
  },
  {
    id: "users",
    code: "users",
    name: "Người dùng",
    iconName: "Users",
    description: "Quản lý tài khoản cán bộ, giảng viên, sinh viên và phân quyền",
    supportedActions: { view: true, create: true, edit: true, delete: true },
    children: [
      {
        id: "users.view_list",
        code: "users.view_list",
        name: "Xem danh sách người dùng",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "users.create_user",
        code: "users.create_user",
        name: "Tạo người dùng",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "users.edit_user",
        code: "users.edit_user",
        name: "Chỉnh sửa người dùng",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "users.roles",
        code: "users.roles",
        name: "Phân quyền",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "users.status",
        code: "users.status",
        name: "Khóa/Mở khóa tài khoản",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
    ],
  },
  {
    id: "monitoring",
    code: "monitoring",
    name: "Giám sát tư vấn",
    iconName: "Headphones",
    description: "Giám sát các phiên tư vấn và chất lượng câu trả lời học vụ",
    supportedActions: { view: true, create: true, edit: true, delete: true },
  },
  {
    id: "rag_eval",
    code: "rag_eval",
    name: "Kiểm thử & Đánh giá RAG",
    iconName: "FlaskConical",
    description: "Chạy bộ test suite đánh giá độ chính xác của câu trả lời RAG",
    supportedActions: { view: true, create: true, edit: true, delete: true },
    children: [
      {
        id: "rag_eval.view_results",
        code: "rag_eval.view_results",
        name: "Xem kết quả kiểm thử RAG",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "rag_eval.run_tests",
        code: "rag_eval.run_tests",
        name: "Khởi chạy phiên test RAG mới",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "rag_eval.config_cases",
        code: "rag_eval.config_cases",
        name: "Cấu hình bộ câu hỏi test & Ground Truth",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
    ],
  },
  {
    id: "analytics",
    code: "analytics",
    name: "Phân tích & Báo cáo",
    iconName: "BarChart3",
    description: "Báo cáo thống kê tần suất hỏi đáp, chủ đề quan tâm của sinh viên",
    supportedActions: { view: true, create: true, edit: true, delete: true },
  },
  {
    id: "ai_config",
    code: "ai_config",
    name: "Cấu hình chatbot",
    iconName: "Sliders",
    description: "Cấu hình hệ thống mô hình LLM, Prompt System và tham số RAG",
    supportedActions: { view: true, create: true, edit: true, delete: true },
    children: [
      {
        id: "ai_config.view",
        code: "ai_config.view",
        name: "Xem thông số cấu hình chatbot",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "ai_config.prompts",
        code: "ai_config.prompts",
        name: "Quản lý và chỉnh sửa System Prompt",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
      {
        id: "ai_config.params",
        code: "ai_config.params",
        name: "Cấu hình tham số Top-K, Temperature",
        supportedActions: { view: true, create: true, edit: true, delete: true },
      },
    ],
  },
  {
    id: "system_logs",
    code: "system_logs",
    name: "Nhật ký hệ thống",
    iconName: "History",
    description: "Xem audit log, nhật ký truy cập và lịch sử thay đổi cấu hình",
    supportedActions: { view: true, create: true, edit: true, delete: true },
  },
];

// Helper to generate full permission set for admin
function getAdminPermissions(): RolePermissionsState {
  const permissions: RolePermissionsState = {};
  PERMISSION_GROUPS.forEach((group) => {
    (["view", "create", "edit", "delete"] as const).forEach((action) => {
      permissions[`${group.id}:${action}`] = true;
    });
    group.children?.forEach((child) => {
      (["view", "create", "edit", "delete"] as const).forEach((action) => {
        permissions[`${child.id}:${action}`] = true;
      });
    });
  });
  return permissions;
}

// Generate officer permissions
function getAcademicOfficerPermissions(): RolePermissionsState {
  const permissions: RolePermissionsState = {};
  // Overview: view, create, edit, delete
  permissions["overview:view"] = true;
  permissions["overview:create"] = false;
  permissions["overview:edit"] = false;
  permissions["overview:delete"] = false;

  // Chat: view, create
  permissions["chat:view"] = true;
  permissions["chat:create"] = true;
  permissions["chat:edit"] = false;
  permissions["chat:delete"] = true;

  // RAG: all
  permissions["rag:view"] = true;
  permissions["rag:create"] = true;
  permissions["rag:edit"] = true;
  permissions["rag:delete"] = true;
  PERMISSION_GROUPS.find((g) => g.id === "rag")?.children?.forEach((child) => {
    permissions[`${child.id}:view`] = true;
    permissions[`${child.id}:create`] = true;
    permissions[`${child.id}:edit`] = true;
    permissions[`${child.id}:delete`] = child.id === "rag.delete";
  });

  // CMS: all
  permissions["cms:view"] = true;
  permissions["cms:create"] = true;
  permissions["cms:edit"] = true;
  permissions["cms:delete"] = true;
  PERMISSION_GROUPS.find((g) => g.id === "cms")?.children?.forEach((child) => {
    permissions[`${child.id}:view`] = true;
    permissions[`${child.id}:create`] = true;
    permissions[`${child.id}:edit`] = true;
    permissions[`${child.id}:delete`] = true;
  });

  // Users: view only, cannot delete or change roles
  permissions["users:view"] = true;
  permissions["users:create"] = true;
  permissions["users:edit"] = true;
  permissions["users:delete"] = false;
  PERMISSION_GROUPS.find((g) => g.id === "users")?.children?.forEach((child) => {
    permissions[`${child.id}:view`] = true;
    permissions[`${child.id}:create`] = child.id === "users.create_user";
    permissions[`${child.id}:edit`] = child.id === "users.edit_user";
    permissions[`${child.id}:delete`] = false;
  });

  // Monitoring
  permissions["monitoring:view"] = true;
  permissions["monitoring:create"] = false;
  permissions["monitoring:edit"] = true;
  permissions["monitoring:delete"] = false;

  // Evaluation
  permissions["rag_eval:view"] = true;
  permissions["rag_eval:create"] = true;
  permissions["rag_eval:edit"] = true;
  permissions["rag_eval:delete"] = false;

  // Analytics
  permissions["analytics:view"] = true;
  permissions["analytics:create"] = false;
  permissions["analytics:edit"] = false;
  permissions["analytics:delete"] = false;

  // AI Config
  permissions["ai_config:view"] = true;
  permissions["ai_config:create"] = false;
  permissions["ai_config:edit"] = false;
  permissions["ai_config:delete"] = false;

  // System Logs
  permissions["system_logs:view"] = true;
  permissions["system_logs:create"] = false;
  permissions["system_logs:edit"] = false;
  permissions["system_logs:delete"] = false;

  return permissions;
}

// Generate lecturer permissions
function getLecturerPermissions(): RolePermissionsState {
  const permissions: RolePermissionsState = {};
  permissions["overview:view"] = true;
  permissions["chat:view"] = true;
  permissions["chat:create"] = true;
  permissions["rag:view"] = true;
  permissions["rag:create"] = true;
  permissions["cms:view"] = true;
  permissions["monitoring:view"] = true;
  permissions["rag_eval:view"] = true;
  return permissions;
}

// Generate student permissions
function getStudentPermissions(): RolePermissionsState {
  const permissions: RolePermissionsState = {};
  permissions["overview:view"] = true;
  permissions["chat:view"] = true;
  permissions["chat:create"] = true;
  return permissions;
}

// Generate guest permissions
function getGuestPermissions(): RolePermissionsState {
  const permissions: RolePermissionsState = {};
  permissions["chat:view"] = true;
  permissions["chat:create"] = true;
  return permissions;
}

export const INITIAL_ROLE_PERMISSIONS: Record<string, RolePermissionsState> = {
  admin: getAdminPermissions(),
  academic_officer: getAcademicOfficerPermissions(),
  lecturer: getLecturerPermissions(),
  student: getStudentPermissions(),
  guest: getGuestPermissions(),
};

export const MOCK_ROLE_USERS: Record<string, RoleUser[]> = {
  admin: [
    {
      id: "u-1",
      name: "Demo Administrator",
      email: "admin@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80",
      department: "Trung tâm CNTT & Thư viện",
      status: "active",
      assignedAt: "2026-01-10",
    },
    {
      id: "u-2",
      name: "TS. Nguyễn Văn Hùng",
      email: "hungnv@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80",
      department: "Ban Giám hiệu",
      status: "active",
      assignedAt: "2026-01-12",
    },
    {
      id: "u-3",
      name: "ThS. Trần Thị Mai",
      email: "maitt@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80",
      department: "Phòng Quản lý Đào tạo",
      status: "active",
      assignedAt: "2026-01-15",
    },
    {
      id: "u-4",
      name: "Kỹ sư Lê Quốc Bảo",
      email: "baolq@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=80",
      department: "Phòng An toàn Thông tin",
      status: "active",
      assignedAt: "2026-02-01",
    },
    {
      id: "u-5",
      name: "ThS. Hoàng Thị Duyên",
      email: "duyenht@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&auto=format&fit=crop&q=80",
      department: "Phòng Khảo thí & Đảm bảo chất lượng",
      status: "active",
      assignedAt: "2026-02-14",
    },
  ],
  academic_officer: [
    {
      id: "u-6",
      name: "ThS. Vũ Quang Minh",
      email: "minhvq@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&auto=format&fit=crop&q=80",
      department: "Phòng Quản lý Đào tạo",
      status: "active",
      assignedAt: "2026-01-20",
    },
    {
      id: "u-7",
      name: "Cán bộ Đỗ Thu Hà",
      email: "hadt@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&auto=format&fit=crop&q=80",
      department: "Phòng Công tác Sinh viên",
      status: "active",
      assignedAt: "2026-02-05",
    },
  ],
  lecturer: [
    {
      id: "u-8",
      name: "PGS.TS Đặng Tiến Dũng",
      email: "dungdt@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=100&auto=format&fit=crop&q=80",
      department: "Khoa Công nghệ Thông tin",
      status: "active",
      assignedAt: "2026-02-10",
    },
    {
      id: "u-9",
      name: "TS. Phạm Thúy Nga",
      email: "ngapt@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&auto=format&fit=crop&q=80",
      department: "Khoa Quản trị Kinh doanh",
      status: "active",
      assignedAt: "2026-02-12",
    },
  ],
  student: [
    {
      id: "u-10",
      name: "Nguyễn Văn Long (D15CNPM)",
      email: "longnv.d15@epu.edu.vn",
      avatarUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=100&auto=format&fit=crop&q=80",
      department: "Khoa Công nghệ Thông tin",
      status: "active",
      assignedAt: "2026-03-01",
    },
  ],
  guest: [],
};

export const MOCK_AUDIT_LOGS: RoleAuditLog[] = [
  {
    id: "log-1",
    timestamp: "2026-10-24 09:15:32",
    actor: "Demo Administrator",
    actorRole: "admin",
    action: "Cập nhật phân quyền",
    targetRole: "admin",
    targetRoleName: "Quản trị viên",
    changedField: "Quyền: Cấu hình chatbot - Sửa",
    previousValue: "Chưa cấp",
    newValue: "Đã cấp quyền",
  },
  {
    id: "log-2",
    timestamp: "2026-10-23 16:30:11",
    actor: "Demo Administrator",
    actorRole: "admin",
    action: "Thu hồi quyền",
    targetRole: "academic_officer",
    targetRoleName: "Cán bộ đào tạo",
    changedField: "Quyền: Phân quyền người dùng",
    previousValue: "Đã cấp quyền",
    newValue: "Đã khóa quyền",
  },
  {
    id: "log-3",
    timestamp: "2026-10-22 14:00:45",
    actor: "TS. Nguyễn Văn Hùng",
    actorRole: "admin",
    action: "Tạo vai trò",
    targetRole: "guest",
    targetRoleName: "Khách",
    changedField: "Khởi tạo vai trò mới",
    previousValue: "—",
    newValue: "Tạo vai trò Khách vãng lai",
  },
  {
    id: "log-4",
    timestamp: "2026-10-20 11:20:18",
    actor: "Demo Administrator",
    actorRole: "admin",
    action: "Cập nhật phân quyền",
    targetRole: "lecturer",
    targetRoleName: "Giảng viên",
    changedField: "Quyền: Kho tri thức RAG - Upload",
    previousValue: "Chưa cấp",
    newValue: "Đã cấp quyền",
  },
  {
    id: "log-5",
    timestamp: "2026-10-18 08:45:00",
    actor: "Demo Administrator",
    actorRole: "admin",
    action: "Cập nhật vai trò",
    targetRole: "student",
    targetRoleName: "Sinh viên",
    changedField: "Mô tả vai trò",
    previousValue: "Sinh viên EPU",
    newValue: "Hỏi đáp tài liệu học vụ",
  },
];
