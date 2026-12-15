"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { UserPlus, FileSpreadsheet, ChevronRight, CheckCircle2, AlertCircle } from "lucide-react";
import {
  AdminUser,
  UserStats,
  UserFilterCriteria,
  UserSortField,
  UserRoleType,
  CreateUserInput,
  RoleInfo,
  TemporaryPasswordResult,
} from "@/types/user";
import { useAuth } from "@/lib/authContext";
import { createAdminUserService } from "@/services/adminUserService";
import { DEPARTMENTS, mergeDepartments } from "@/data/departments";
import { Button } from "@/components/ui/button";
import { UserStatsCards } from "./UserStatsCards";
import { UserFiltersToolbar } from "./UserFiltersToolbar";
import { UserTable } from "./UserTable";
import { UserDetailSheet, type DetailTab } from "./UserDetailSheet";
import { UserFormDialog } from "./UserFormDialog";
import { UserImportDialog } from "./UserImportDialog";
import { UserStatusDialog } from "./UserStatusDialog";
import { UserPagination } from "./UserPagination";
import { UserCredentialsDialog } from "./UserCredentialsDialog";
import { UserDeleteDialog } from "./UserDeleteDialog";
import { UserRoleDialog } from "./UserRoleDialog";
import { UserResetPasswordDialog } from "./UserResetPasswordDialog";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Đã có lỗi xảy ra. Vui lòng thử lại.";

const EMPTY_FILTER: UserFilterCriteria = {
  query: "",
  role: "all",
  status: "all",
  department: "all",
  createdRange: "all",
};

/** Delay before a search keystroke reloads the list. */
const SEARCH_DEBOUNCE_MS = 300;

export function UserManagementClient() {
  const { authFetch, user: currentUser } = useAuth();
  const service = useMemo(() => createAdminUserService(authFetch), [authFetch]);

  const [stats, setStats] = useState<UserStats | null>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<string[]>(DEPARTMENTS);
  const [roles, setRoles] = useState<RoleInfo[]>([]);

  // Sorting
  const [sortBy, setSortBy] = useState<UserSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Selection
  const [selectedUser, setSelectedUser] = useState<AdminUser | undefined>(undefined);
  const [detailTab, setDetailTab] = useState<DetailTab>("info");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filters: `filter` follows the inputs, `appliedFilter` drives the request (search debounced).
  const [filter, setFilter] = useState<UserFilterCriteria>(EMPTY_FILTER);
  const [appliedFilter, setAppliedFilter] = useState<UserFilterCriteria>(EMPTY_FILTER);

  useEffect(() => {
    const delay = filter.query === appliedFilter.query ? 0 : SEARCH_DEBOUNCE_MS;
    const timer = setTimeout(() => setAppliedFilter(filter), delay);
    return () => clearTimeout(timer);
  }, [filter, appliedFilter.query]);

  const isFiltered =
    Boolean(appliedFilter.query.trim()) ||
    appliedFilter.role !== "all" ||
    appliedFilter.status !== "all" ||
    appliedFilter.department !== "all" ||
    appliedFilter.createdRange !== "all";

  // Dialogs state
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<AdminUser | undefined>(undefined);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [userToToggleStatus, setUserToToggleStatus] = useState<AdminUser | undefined>(undefined);
  const [userToDelete, setUserToDelete] = useState<AdminUser | undefined>(undefined);
  const [userToChangeRole, setUserToChangeRole] = useState<AdminUser | undefined>(undefined);
  const [userToReset, setUserToReset] = useState<AdminUser | undefined>(undefined);
  const [credentials, setCredentials] = useState<
    (TemporaryPasswordResult & { reason: "created" | "reset" }) | null
  >(null);

  // Toast notification
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = useCallback((type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  }, []);

  const loadStats = useCallback(async () => {
    setIsStatsLoading(true);
    try {
      setStats(await service.getStats());
    } catch (error) {
      showNotification("error", errorMessage(error));
    } finally {
      setIsStatsLoading(false);
    }
  }, [service, showNotification]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const loadRoles = useCallback(async () => {
    try {
      setRoles(await service.getRoles());
    } catch {
      setRoles([]); // the roles tab says the list could not be loaded
    }
  }, [service]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  // Units already stored on accounts complete the built-in list.
  useEffect(() => {
    service
      .getDepartments()
      .then((fromApi) => setDepartments(mergeDepartments(fromApi)))
      .catch(() => setDepartments(DEPARTMENTS));
  }, [service]);

  // Fetch users with current criteria; a response that arrives after a newer request is ignored.
  const latestRequest = useRef(0);
  const fetchUsers = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setIsLoading(true);
    setListError(null);
    try {
      const res = await service.listUsers({
        filter: appliedFilter,
        page: currentPage,
        pageSize,
        sortBy,
        sortOrder,
      });
      if (requestId !== latestRequest.current) return;
      if (res.users.length === 0 && currentPage > res.totalPages) {
        // The last page emptied (e.g. after a deletion): go back one page.
        setCurrentPage(res.totalPages);
        return;
      }
      setUsers(res.users);
      setTotalItems(res.total);
      setTotalPages(res.totalPages);
      // Keep the open detail panel in sync with the refreshed row.
      setSelectedUser((current) =>
        current ? res.users.find((u) => u.id === current.id) ?? current : current
      );
    } catch (error) {
      if (requestId !== latestRequest.current) return;
      setUsers([]);
      setTotalItems(0);
      setTotalPages(1);
      setListError(errorMessage(error));
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false);
    }
  }, [service, appliedFilter, currentPage, pageSize, sortBy, sortOrder]);

  // Row selection only applies to the rows on screen.
  useEffect(() => {
    setSelectedIds([]);
  }, [appliedFilter, currentPage, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchUsers(), loadStats()]);
  }, [fetchUsers, loadStats]);

  // Handle Sort Change
  const handleSortChange = (column: UserSortField) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder(column === "name" ? "asc" : "desc");
    }
    setCurrentPage(1);
  };

  // Handle Selection
  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(users.map((u) => u.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleCheckUser = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, userId]);
    } else {
      setSelectedIds((prev) => prev.filter((id) => id !== userId));
    }
  };

  // User Actions
  const handleOpenCreateDialog = () => {
    setUserToEdit(undefined);
    setIsFormDialogOpen(true);
  };

  const handleOpenEditDialog = (user: AdminUser) => {
    setUserToEdit(user);
    setIsFormDialogOpen(true);
  };

  const handleOpenStatusDialog = (user: AdminUser) => {
    setUserToToggleStatus(user);
    setIsStatusDialogOpen(true);
  };

  // Errors propagate to the form, which shows them next to the fields.
  const handleFormSubmit = async (data: CreateUserInput, editId?: string) => {
    if (editId && userToEdit) {
      const updated = await service.updateUser(userToEdit, data);
      showNotification("success", `Cập nhật thành công thông tin ${updated.name}`);
      if (selectedUser?.id === editId) {
        setSelectedUser(updated);
      }
    } else {
      const created = await service.createUser(data);
      setCredentials({ ...created, reason: "created" });
      setSelectedUser(created.user);
    }
    await refreshAll();
  };

  const suggestEmail = useCallback((name: string) => service.suggestEmail(name), [service]);

  const loadActivities = useCallback((id: string) => service.getActivities(id), [service]);

  const handleSelectUser = (user: AdminUser) => {
    if (user.id !== selectedUser?.id) setDetailTab("info");
    setSelectedUser(user);
  };

  const handleOpenTab = (user: AdminUser, tab: DetailTab) => {
    setSelectedUser(user);
    setDetailTab(tab);
  };

  const handleConfirmRoleChange = async (user: AdminUser, role: UserRoleType) => {
    const updated = await service.changeRole(user, role);
    showNotification(
      "success",
      `Đã đổi vai trò của ${updated.name} thành ${updated.roleLabel}. Người dùng cần đăng nhập lại.`
    );
    if (selectedUser?.id === updated.id) setSelectedUser(updated);
    await Promise.all([refreshAll(), loadRoles()]);
  };

  const handleConfirmDelete = async (user: AdminUser) => {
    await service.deleteUser(user.id);
    showNotification("success", `Đã xóa tài khoản ${user.name}`);
    if (selectedUser?.id === user.id) setSelectedUser(undefined);
    await refreshAll();
  };

  // Errors propagate to the dialog, which shows them.
  const handleConfirmStatusToggle = async (user: AdminUser, reason?: string) => {
    const updated =
      user.status === "active"
        ? await service.lockUser(user, reason)
        : await service.unlockUser(user);
    showNotification(
      "success",
      updated.status === "active"
        ? `Đã mở khóa tài khoản ${updated.name}`
        : `Đã khóa tài khoản ${updated.name}; người dùng đã bị đăng xuất`
    );
    if (selectedUser?.id === updated.id) {
      setSelectedUser(updated);
    }
    await refreshAll();
  };

  const handleConfirmResetPassword = async (user: AdminUser) => {
    const result = await service.resetPassword(user);
    setCredentials({ ...result, reason: "reset" });
    if (selectedUser?.id === user.id) setSelectedUser(result.user);
    await fetchUsers();
  };

  const handleResetFilter = () => {
    setFilter(EMPTY_FILTER);
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      {/* 1. Breadcrumb navigation */}
      <div className="flex items-center gap-2 text-xs text-[#667DAA] dark:text-[#9CB1D3]">
        <Link href="/admin" className="hover:text-[#0866F5] transition-colors">
          Tổng quan
        </Link>
        <ChevronRight className="w-3 h-3" />
        <span>Người dùng</span>
        <ChevronRight className="w-3 h-3" />
        <span className="font-semibold text-[#07164F] dark:text-white">
          Danh sách người dùng
        </span>
      </div>

      {/* 2. Page Header: Title, Description & Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#07164F] dark:text-white tracking-tight">
            Danh sách người dùng
          </h1>
          <p className="text-sm text-[#667DAA] dark:text-[#9CB1D3] mt-1">
            Quản lý tài khoản người dùng trong hệ thống, phân quyền và trạng thái truy cập.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            className="h-9 px-4 text-xs font-semibold rounded-lg flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Nhập từ Excel</span>
          </Button>
          <Button
            type="button"
            onClick={handleOpenCreateDialog}
            className="h-9 px-4 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-sm flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Thêm người dùng</span>
          </Button>
        </div>
      </div>

      {/* 3. Notification Toast Feedback */}
      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-2.5 px-4 py-3 rounded-lg text-xs font-medium animate-in fade-in slide-in-from-top-2 duration-200 border ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* 4. KPI Statistics Cards */}
      <UserStatsCards stats={stats} isLoading={isStatsLoading} />

      {/* 5. Filter Toolbar */}
      <UserFiltersToolbar
        filter={filter}
        departments={departments}
        onFilterChange={(newFilter) => {
          setFilter(newFilter);
          setCurrentPage(1);
        }}
        onResetFilter={handleResetFilter}
      />

      {/* 6. Bulk Action Bar (when rows are selected) */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between px-4 py-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 rounded-lg text-xs text-[#0866F5] dark:text-blue-300">
          <div className="font-medium">
            Đã chọn <strong>{selectedIds.length}</strong> người dùng
          </div>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-xs hover:underline font-semibold"
          >
            Bỏ chọn tất cả
          </button>
        </div>
      )}

      {/* 7. Main Table & Side Panel Area */}
      <div className="flex flex-col lg:flex-row items-start gap-4">
        {/* Table column */}
        <div className="flex-1 min-w-0 w-full">
          <UserTable
            users={users}
            selectedUser={selectedUser}
            selectedIds={selectedIds}
            isLoading={isLoading}
            error={listError}
            onRetry={fetchUsers}
            isFiltered={isFiltered}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            onSelectUser={handleSelectUser}
            onToggleSelectAll={handleToggleSelectAll}
            onToggleCheckUser={handleToggleCheckUser}
            onEditUser={handleOpenEditDialog}
            onToggleLockUser={handleOpenStatusDialog}
            onDeleteUser={setUserToDelete}
            onResetPassword={setUserToReset}
            onOpenTab={handleOpenTab}
            currentUserId={currentUser?.id}
          />
        </div>

        {/* Right Detail Panel (visible when a user is selected) */}
        {selectedUser && (
          <UserDetailSheet
            user={selectedUser}
            tab={detailTab}
            onTabChange={setDetailTab}
            roles={roles}
            isSelf={selectedUser.id === currentUser?.id}
            onClose={() => setSelectedUser(undefined)}
            onEdit={handleOpenEditDialog}
            onToggleLock={handleOpenStatusDialog}
            onDelete={setUserToDelete}
            onChangeRole={setUserToChangeRole}
            onResetPassword={setUserToReset}
            loadActivities={loadActivities}
          />
        )}
      </div>

      {/* 8. Pagination */}
      <UserPagination
        currentPage={currentPage}
        pageSize={pageSize}
        totalItems={totalItems}
        totalPages={totalPages}
        onPageChange={(page) => setCurrentPage(page)}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      {/* 9. Dialogs */}
      <UserFormDialog
        open={isFormDialogOpen}
        onOpenChange={setIsFormDialogOpen}
        userToEdit={userToEdit}
        departments={departments}
        suggestEmail={suggestEmail}
        onSubmit={handleFormSubmit}
      />

      {isImportOpen && (
        <UserImportDialog
          service={service}
          onClose={() => setIsImportOpen(false)}
          onImported={refreshAll}
        />
      )}

      <UserCredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />

      <UserRoleDialog
        user={userToChangeRole}
        roles={roles}
        onOpenChange={(open) => !open && setUserToChangeRole(undefined)}
        onConfirm={handleConfirmRoleChange}
      />

      <UserResetPasswordDialog
        user={userToReset}
        onOpenChange={(open) => !open && setUserToReset(undefined)}
        onConfirm={handleConfirmResetPassword}
      />

      <UserDeleteDialog
        user={userToDelete}
        onOpenChange={(open) => !open && setUserToDelete(undefined)}
        onConfirm={handleConfirmDelete}
      />

      <UserStatusDialog
        open={isStatusDialogOpen}
        onOpenChange={setIsStatusDialogOpen}
        user={userToToggleStatus}
        onConfirm={handleConfirmStatusToggle}
      />
    </div>
  );
}
