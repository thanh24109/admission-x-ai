"use client";

import React, { useState } from "react";
import { Search, UserCheck, ShieldAlert } from "lucide-react";
import { RoleUser } from "@/types/role";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface RoleUsersTabProps {
  roleName: string;
  users: RoleUser[];
}

export function RoleUsersTab({ roleName, users }: RoleUsersTabProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredUsers = users.filter((u) => {
    return (
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.department.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="space-y-3 pt-3">
      {/* Search Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm người dùng theo tên, email, đơn vị..."
            className="pl-9 h-8 text-xs bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 rounded-lg focus-visible:ring-1 focus-visible:ring-primary"
          />
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Tổng số: <strong>{filteredUsers.length}</strong> người dùng
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200/90 dark:border-slate-800">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 font-medium">
              <th className="py-2.5 px-3 min-w-[200px]">Họ và tên</th>
              <th className="py-2.5 px-3 min-w-[180px]">Đơn vị / Khoa</th>
              <th className="py-2.5 px-3 min-w-[120px] text-center">Trạng thái</th>
              <th className="py-2.5 px-3 min-w-[110px] text-right">Ngày gán</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {filteredUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-12 text-center text-slate-400 dark:text-slate-500"
                >
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <UserCheck className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                    <span>
                      {users.length === 0
                        ? `Chưa có người dùng nào được gán vai trò ${roleName}`
                        : "Không tìm thấy người dùng phù hợp"}
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr
                  key={user.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {/* User info */}
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-7 w-7 rounded-full border border-slate-200 dark:border-slate-700">
                        <AvatarImage src={user.avatarUrl} alt={user.name} />
                        <AvatarFallback className="text-[10px] bg-slate-100 text-slate-700 font-semibold">
                          {user.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white leading-tight">
                          {user.name}
                        </div>
                        <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                          {user.email}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Department */}
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                    {user.department}
                  </td>

                  {/* Status */}
                  <td className="py-2.5 px-3 text-center">
                    {user.status === "active" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Hoạt động</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/50">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        <span>Tạm khóa</span>
                      </span>
                    )}
                  </td>

                  {/* Assigned At */}
                  <td className="py-2.5 px-3 text-right text-slate-400 text-[11px] font-mono">
                    {user.assignedAt}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
