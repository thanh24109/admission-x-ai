"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { UserPlus, ChevronRight, CheckCircle2, AlertCircle } from "lucide-react";
import {
  AdminUser,
  UserStats,
  UserFilterCriteria,
  UserSortField,
  CreateUserInput,
} from "@/types/user";
import { useAuth } from "@/lib/authContext";
import { createAdminUserService } from "@/services/adminUserService";
import { Button } from "@/components/ui/button";
import { UserStatsCards } from "./UserStatsCards";
import { UserFiltersToolbar } from "./UserFiltersToolbar";
import { UserTable } from "./UserTable";
import { UserDetailSheet } from "./UserDetailSheet";
import { UserFormDialog } from "./UserFormDialog";
import { UserStatusDialog } from "./UserStatusDialog";
import { UserPagination } from "./UserPagination";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Đã có lỗi xảy ra. Vui lòng thử lại.";

export function UserManagementClient() {
  const { authFetch } = useAuth();
  const service = useMemo(() => createAdminUserService(authFetch), [authFetch]);

  const [stats, setStats] = useState<UserStats | null>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState<UserSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Selection
  const [selectedUser, setSelectedUser] = useState<AdminUser | undefined>(undefined);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filters
  const [filter, setFilter] = useState<UserFilterCriteria>({
    query: "",
    role: "all",
    status: "all",
    department: "all",
    createdRange: "all",
  });

  // Dialogs state
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<AdminUser | undefined>(undefined);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [userToToggleStatus, setUserToToggleStatus] = useState<AdminUser | undefined>(undefined);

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

  // Fetch users with current criteria
  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await service.listUsers({ filter, page: currentPage, pageSize, sortBy, sortOrder });
      setUsers(res.users);
      setTotalItems(res.total);
      setTotalPages(res.totalPages);
      // Keep the open detail panel in sync with the refreshed row.
      setSelectedUser((current) =>
        current ? res.users.find((u) => u.id === current.id) ?? current : current
      );
    } catch (error) {
      setUsers([]);
      setTotalItems(0);
      setTotalPages(1);
      showNotification("error", errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [service, filter, currentPage, pageSize, sortBy, sortOrder, showNotification]);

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

  const handleFormSubmit = async (data: CreateUserInput, editId?: string) => {
    try {
      if (editId && userToEdit) {
        const updated = await service.updateUser(userToEdit, data);
        showNotification("success", `Cập nhật thành công thông tin ${updated.name}`);
        if (selectedUser?.id === editId) {
          setSelectedUser(updated);
        }
      } else {
        const { user: created, temporaryPassword } = await service.createUser(data);
        showNotification(
          "success",
          `Đã tạo tài khoản ${created.email}. Mật khẩu tạm: ${temporaryPassword}`
        );
        setSelectedUser(created);
      }
      await refreshAll();
    } catch (error) {
      showNotification("error", errorMessage(error));
      throw error;
    }
  };

  const handleConfirmStatusToggle = async (user: AdminUser, reason?: string) => {
    try {
      const updated =
        user.status === "active"
          ? await service.lockUser(user, reason)
          : await service.unlockUser(user);
      const actionText = updated.status === "active" ? "Mở khóa" : "Khóa";
      showNotification("success", `${actionText} thành công tài khoản ${updated.name}`);
      if (selectedUser?.id === updated.id) {
        setSelectedUser(updated);
      }
      await refreshAll();
    } catch (error) {
      showNotification("error", errorMessage(error));
      throw error;
    }
  };

  const handleResetFilter = () => {
    setFilter({
      query: "",
      role: "all",
      status: "all",
      department: "all",
      createdRange: "all",
    });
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

        <Button
          type="button"
          onClick={handleOpenCreateDialog}
          className="h-9 px-4 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-sm flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>+ Thêm người dùng</span>
        </Button>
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
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            onSelectUser={(u) => setSelectedUser(u)}
            onToggleSelectAll={handleToggleSelectAll}
            onToggleCheckUser={handleToggleCheckUser}
            onEditUser={handleOpenEditDialog}
            onToggleLockUser={handleOpenStatusDialog}
          />
        </div>

        {/* Right Detail Panel (visible when a user is selected) */}
        {selectedUser && (
          <UserDetailSheet
            user={selectedUser}
            onClose={() => setSelectedUser(undefined)}
            onEdit={handleOpenEditDialog}
            onToggleLock={handleOpenStatusDialog}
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
        onSubmit={handleFormSubmit}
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
