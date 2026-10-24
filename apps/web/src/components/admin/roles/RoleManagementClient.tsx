"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Role, RoleUser, RoleAuditLog } from "@/types/role";
import { RolePermissionsState } from "@/types/permission";
import { roleService } from "@/services/roleService";
import { RoleManagementHeader } from "./RoleManagementHeader";
import { RoleListPanel } from "./RoleListPanel";
import { RoleDetailsPanel } from "./RoleDetailsPanel";
import { CreateRoleDialog } from "./CreateRoleDialog";
import { EditRoleDialog } from "./EditRoleDialog";
import { DeleteRoleDialog } from "./DeleteRoleDialog";
import { GlobalAuditLogDialog } from "./GlobalAuditLogDialog";

export function RoleManagementClient() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [permissions, setPermissions] = useState<RolePermissionsState>({});
  const [roleUsers, setRoleUsers] = useState<RoleUser[]>([]);
  const [roleAuditLogs, setRoleAuditLogs] = useState<RoleAuditLog[]>([]);
  const [globalAuditLogs, setGlobalAuditLogs] = useState<RoleAuditLog[]>([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isGlobalAuditOpen, setIsGlobalAuditOpen] = useState(false);

  const [roleToEdit, setRoleToEdit] = useState<Role | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null);

  // Load initial data
  const loadRoles = useCallback(async () => {
    const list = await roleService.getRoles();
    setRoles(list);
    return list;
  }, []);

  const loadRoleDetails = useCallback(async (role: Role) => {
    const [perms, users, logs] = await Promise.all([
      roleService.getRolePermissions(role.code),
      roleService.getRoleUsers(role.code),
      roleService.getAuditLogs(role.code),
    ]);
    setPermissions(perms);
    setRoleUsers(users);
    setRoleAuditLogs(logs);
  }, []);

  useEffect(() => {
    loadRoles().then((list) => {
      if (list.length > 0) {
        setSelectedRole(list[0]);
        loadRoleDetails(list[0]);
      }
    });
    roleService.getAuditLogs().then(setGlobalAuditLogs);
  }, [loadRoles, loadRoleDetails]);

  // Handle selecting a role
  const handleSelectRole = (role: Role) => {
    setSelectedRole(role);
    loadRoleDetails(role);
  };

  // Create Role
  const handleCreateRole = async (data: {
    name: string;
    code: string;
    description: string;
    status: "active" | "inactive";
  }) => {
    const newRole = await roleService.createRole(data);
    const updated = await loadRoles();
    setSelectedRole(newRole);
    await loadRoleDetails(newRole);
    const allLogs = await roleService.getAuditLogs();
    setGlobalAuditLogs(allLogs);
  };

  // Edit Role
  const handleOpenEdit = (role: Role) => {
    setRoleToEdit(role);
    setIsEditOpen(true);
  };

  const handleUpdateRole = async (
    id: string,
    data: { name: string; description: string; status: "active" | "inactive" }
  ) => {
    const updated = await roleService.updateRole(id, data);
    await loadRoles();
    if (selectedRole?.id === id) {
      setSelectedRole(updated);
      await loadRoleDetails(updated);
    }
    const allLogs = await roleService.getAuditLogs();
    setGlobalAuditLogs(allLogs);
  };

  // Delete Role
  const handleOpenDelete = (role: Role) => {
    setRoleToDelete(role);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = async (id: string) => {
    await roleService.deleteRole(id);
    const updated = await loadRoles();
    if (selectedRole?.id === id) {
      const nextRole = updated[0] || null;
      setSelectedRole(nextRole);
      if (nextRole) {
        await loadRoleDetails(nextRole);
      }
    }
    const allLogs = await roleService.getAuditLogs();
    setGlobalAuditLogs(allLogs);
  };

  // Toggle Status (Kích hoạt / Tạm khóa)
  const handleToggleStatus = async (role: Role) => {
    const nextStatus = role.status === "active" ? "inactive" : "active";
    await handleUpdateRole(role.id, {
      name: role.name,
      description: role.description,
      status: nextStatus,
    });
  };

  // Clone Role
  const handleCloneRole = async (role: Role) => {
    const cloneCode = `${role.code}_copy_${Date.now().toString().slice(-4)}`;
    const cloneName = `Bản sao - ${role.name}`;
    await handleCreateRole({
      name: cloneName,
      code: cloneCode,
      description: `Bản sao nhân bản từ vai trò ${role.name}. ${role.description}`,
      status: "active",
    });
  };

  // Save Permissions
  const handleSavePermissions = async (
    updatedPermissions: RolePermissionsState
  ) => {
    if (!selectedRole) return;
    await roleService.updateRolePermissions(
      selectedRole.code,
      updatedPermissions
    );
    setPermissions(updatedPermissions);
    const [updatedLogs, allLogs] = await Promise.all([
      roleService.getAuditLogs(selectedRole.code),
      roleService.getAuditLogs(),
    ]);
    setRoleAuditLogs(updatedLogs);
    setGlobalAuditLogs(allLogs);
  };

  return (
    <div className="w-full">
      {/* Page Header */}
      <RoleManagementHeader
        onOpenCreateRole={() => setIsCreateOpen(true)}
        onOpenAuditLogs={() => setIsGlobalAuditOpen(true)}
      />

      {/* Main Two-Column Layout */}
      <div className="flex flex-col lg:flex-row items-start gap-4">
        {/* Left Column: Role List (~52%) */}
        <div className="w-full lg:w-[52%] shrink-0">
          <RoleListPanel
            roles={roles}
            selectedRoleId={selectedRole?.id || ""}
            onSelectRole={handleSelectRole}
            onEditRole={handleOpenEdit}
            onDeleteRole={handleOpenDelete}
            onToggleStatus={handleToggleStatus}
            onCloneRole={handleCloneRole}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />
        </div>

        {/* Right Column: Role Details & Matrix (~48%) */}
        <div className="w-full lg:w-[48%] flex-1 min-w-0">
          <RoleDetailsPanel
            selectedRole={selectedRole || undefined}
            permissions={permissions}
            users={roleUsers}
            auditLogs={roleAuditLogs}
            onEditRole={handleOpenEdit}
            onSavePermissions={handleSavePermissions}
          />
        </div>
      </div>

      {/* Dialogs */}
      <CreateRoleDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={handleCreateRole}
      />

      <EditRoleDialog
        role={roleToEdit}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSubmit={handleUpdateRole}
      />

      <DeleteRoleDialog
        role={roleToDelete}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        onConfirm={handleConfirmDelete}
      />

      <GlobalAuditLogDialog
        open={isGlobalAuditOpen}
        onOpenChange={setIsGlobalAuditOpen}
        logs={globalAuditLogs}
      />
    </div>
  );
}
