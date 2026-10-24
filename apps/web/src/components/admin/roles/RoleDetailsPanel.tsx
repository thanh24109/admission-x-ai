"use client";

import React, { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Role, RoleUser, RoleAuditLog } from "@/types/role";
import { RolePermissionsState } from "@/types/permission";
import { RoleDetailsHeader } from "./RoleDetailsHeader";
import { RoleDetailTabs, RoleDetailTabKey } from "./RoleDetailTabs";
import { PermissionMatrix } from "./PermissionMatrix";
import { RoleUsersTab } from "./RoleUsersTab";
import { RoleAuditLogTab } from "./RoleAuditLogTab";

interface RoleDetailsPanelProps {
  selectedRole?: Role;
  permissions: RolePermissionsState;
  users: RoleUser[];
  auditLogs: RoleAuditLog[];
  onEditRole: (role: Role) => void;
  onSavePermissions: (updated: RolePermissionsState) => Promise<void>;
}

export function RoleDetailsPanel({
  selectedRole,
  permissions,
  users,
  auditLogs,
  onEditRole,
  onSavePermissions,
}: RoleDetailsPanelProps) {
  const [activeTab, setActiveTab] = useState<RoleDetailTabKey>("permissions");

  if (!selectedRole) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-8 shadow-xs flex flex-col items-center justify-center min-h-[640px] text-center">
        <ShieldAlert className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
        <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200">
          Chưa chọn vai trò
        </h3>
        <p className="text-xs text-slate-400 max-w-sm mt-1">
          Chọn một vai trò từ danh sách bên trái để xem chi tiết và cấu hình
          phân quyền chức năng.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col min-h-[640px]">
      {/* Title */}
      <div className="mb-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Chi tiết vai trò
        </h2>
      </div>

      {/* Role Details Header */}
      <RoleDetailsHeader
        role={selectedRole}
        onEdit={() => onEditRole(selectedRole)}
      />

      {/* Tabs */}
      <div className="mt-2">
        <RoleDetailTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          userCount={selectedRole.userCount}
        />
      </div>

      {/* Tab Contents */}
      <div className="flex-1">
        {activeTab === "permissions" && (
          <PermissionMatrix
            key={selectedRole.code}
            roleCode={selectedRole.code}
            roleName={selectedRole.name}
            isSystemRole={selectedRole.isSystem}
            initialPermissions={permissions}
            onSave={onSavePermissions}
          />
        )}

        {activeTab === "users" && (
          <RoleUsersTab
            roleName={selectedRole.name}
            users={users}
          />
        )}

        {activeTab === "audit" && (
          <RoleAuditLogTab
            roleName={selectedRole.name}
            auditLogs={auditLogs}
          />
        )}
      </div>
    </div>
  );
}
