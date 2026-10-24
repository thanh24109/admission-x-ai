export type PermissionAction = "view" | "create" | "edit" | "delete";

export interface PermissionCapability {
  id: string; // e.g. "users.view", "users.create", "users.edit", "users.roles", "users.status"
  code: string;
  name: string;
  description?: string;
  // Supported actions for this specific capability row (if undefined or true, supported)
  supportedActions: {
    view: boolean;
    create: boolean;
    edit: boolean;
    delete: boolean;
  };
}

export interface PermissionGroup {
  id: string; // e.g. "overview", "chat", "rag", "cms", "users", "monitoring", "rag_eval", "analytics", "ai_config", "system_logs"
  code: string;
  name: string;
  iconName: string;
  description?: string;
  supportedActions: {
    view: boolean;
    create: boolean;
    edit: boolean;
    delete: boolean;
  };
  children?: PermissionCapability[];
}

// Stores whether a role has a permission:
// Key could be `${groupId}:${action}` or `${capabilityId}:${action}`
export type RolePermissionsState = Record<string, boolean>;

export interface PermissionMatrixFilter {
  searchQuery: string;
}
