export type RoleStatus = "active" | "inactive";

export type RoleCode =
  | "admin"
  | "academic_officer"
  | "lecturer"
  | "student"
  | "guest"
  | string;

export interface Role {
  id: string;
  code: RoleCode;
  name: string;
  description: string;
  userCount: number;
  status: RoleStatus;
  isSystem: boolean; // System roles cannot be deleted
  iconType: "shield" | "users" | "graduation_cap" | "user_round" | "user";
  colorClass: "purple" | "blue" | "green" | "cyan" | "orange";
  createdAt: string;
  updatedAt: string;
}

export interface RoleUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  department: string;
  status: "active" | "inactive";
  assignedAt: string;
}

export interface RoleAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  targetRole: string;
  targetRoleName: string;
  changedField: string;
  previousValue: string;
  newValue: string;
}
