"use client";

import React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Users, AlertCircle, RotateCcw } from "lucide-react";
import { AdminUser, UserSortField } from "@/types/user";
import { Checkbox } from "@/components/ui/checkbox";
import { UserTableRow } from "./UserTableRow";
import type { DetailTab } from "./UserDetailSheet";

interface UserTableProps {
  users: AdminUser[];
  selectedUser?: AdminUser;
  selectedIds: string[];
  isLoading?: boolean;
  /** Message of the last failed load; shown instead of the rows. */
  error?: string | null;
  onRetry?: () => void;
  /** Whether filters are active (changes the empty-state hint). */
  isFiltered?: boolean;
  sortBy: UserSortField;
  sortOrder: "asc" | "desc";
  onSortChange: (sortBy: UserSortField) => void;
  onSelectUser: (user: AdminUser) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onToggleCheckUser: (userId: string, checked: boolean) => void;
  onEditUser: (user: AdminUser) => void;
  onToggleLockUser: (user: AdminUser) => void;
  onDeleteUser: (user: AdminUser) => void;
  onResetPassword: (user: AdminUser) => void;
  onOpenTab: (user: AdminUser, tab: DetailTab) => void;
  /** Id of the signed-in administrator (no lock/delete on their own row). */
  currentUserId?: string;
}

export function UserTable({
  users,
  selectedUser,
  selectedIds,
  isLoading = false,
  error = null,
  onRetry,
  isFiltered = false,
  sortBy,
  sortOrder,
  onSortChange,
  onSelectUser,
  onToggleSelectAll,
  onToggleCheckUser,
  onEditUser,
  onToggleLockUser,
  onDeleteUser,
  onResetPassword,
  onOpenTab,
  currentUserId,
}: UserTableProps) {
  const allChecked =
    users.length > 0 && users.every((u) => selectedIds.includes(u.id));
  const sortIcon = (column: UserSortField) => {
    if (sortBy !== column) return <ArrowUpDown className="w-3 h-3 text-[#667DAA]" />;
    return sortOrder === "asc" ? (
      <ArrowUp className="w-3 h-3 text-[#0866F5]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0866F5]" />
    );
  };
  const ariaSort = (column: UserSortField) =>
    sortBy === column ? (sortOrder === "asc" ? "ascending" : "descending") : "none";

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-xl overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#667DAA] dark:text-[#9CB1D3] font-semibold">
              {/* Checkbox */}
              <th className="py-3 px-3 w-10 text-center">
                <Checkbox
                  checked={allChecked}
                  onChange={(e) => onToggleSelectAll(e.target.checked)}
                  aria-label="Chọn tất cả người dùng"
                  className="border-[#CBD5E1] dark:border-slate-700"
                />
              </th>

              {/* Order # */}
              <th className="py-3 px-2 w-8">#</th>

              {/* Người dùng */}
              <th className="py-3 px-3 min-w-[200px]" aria-sort={ariaSort("name")}>
                <button
                  type="button"
                  onClick={() => onSortChange("name")}
                  className="flex items-center gap-1.5 hover:text-[#07164F] dark:hover:text-white transition-colors"
                >
                  <span>Người dùng</span>
                  {sortIcon("name")}
                </button>
              </th>

              {/* Mã định danh */}
              <th className="py-3 px-3 min-w-[110px]">Mã định danh</th>

              {/* Vai trò */}
              <th className="py-3 px-3 min-w-[120px]">Vai trò</th>

              {/* Đơn vị */}
              <th className="py-3 px-3 min-w-[160px]">Đơn vị</th>

              {/* Trạng thái */}
              <th className="py-3 px-3 min-w-[130px]">Trạng thái</th>

              {/* Ngày tạo */}
              <th className="py-3 px-3 min-w-[110px]" aria-sort={ariaSort("createdAt")}>
                <button
                  type="button"
                  onClick={() => onSortChange("createdAt")}
                  className="flex items-center gap-1.5 hover:text-[#07164F] dark:hover:text-white transition-colors"
                >
                  <span>Ngày tạo</span>
                  {sortIcon("createdAt")}
                </button>
              </th>

              {/* Thao tác */}
              <th className="py-3 px-3 text-right min-w-[100px]">Thao tác</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E3ECF8] dark:divide-[#1E3048]">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-[#0866F5] border-t-transparent rounded-full animate-spin" />
                    <span>Đang tải danh sách người dùng...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={9} className="py-16 text-center">
                  <div className="flex flex-col items-center justify-center gap-2" role="alert">
                    <AlertCircle className="w-10 h-10 text-rose-400/70" />
                    <span className="text-sm font-semibold text-[#07164F] dark:text-white">
                      Không tải được danh sách người dùng
                    </span>
                    <span className="text-xs text-[#667DAA] dark:text-[#9CB1D3] max-w-sm">
                      {error}
                    </span>
                    {onRetry && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0866F5] hover:underline"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Thử lại
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Users className="w-10 h-10 text-[#667DAA]/40 dark:text-[#9CB1D3]/40" />
                    <span className="text-sm font-semibold text-[#07164F] dark:text-white">
                      {isFiltered ? "Không tìm thấy người dùng phù hợp" : "Chưa có người dùng nào"}
                    </span>
                    <span className="text-xs text-[#667DAA] dark:text-[#9CB1D3] max-w-sm">
                      {isFiltered
                        ? "Thử điều chỉnh lại từ khóa tìm kiếm hoặc đặt lại các bộ lọc vai trò, đơn vị, trạng thái, thời gian tạo."
                        : "Dùng nút “Thêm người dùng” để tạo tài khoản đầu tiên."}
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <UserTableRow
                  key={user.id}
                  user={user}
                  isSelected={selectedUser?.id === user.id}
                  isChecked={selectedIds.includes(user.id)}
                  onSelect={onSelectUser}
                  onToggleCheck={(checked) => onToggleCheckUser(user.id, checked)}
                  isSelf={user.id === currentUserId}
                  onEdit={onEditUser}
                  onToggleLock={onToggleLockUser}
                  onDelete={onDeleteUser}
                  onResetPassword={onResetPassword}
                  onOpenTab={onOpenTab}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
