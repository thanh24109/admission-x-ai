"use client";

import React, { useState } from "react";
import { History, Search, ArrowRight } from "lucide-react";
import { RoleAuditLog } from "@/types/role";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface GlobalAuditLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logs: RoleAuditLog[];
}

export function GlobalAuditLogDialog({
  open,
  onOpenChange,
  logs,
}: GlobalAuditLogDialogProps) {
  const [search, setSearch] = useState("");

  const filtered = logs.filter((log) => {
    const q = search.toLowerCase();
    return (
      log.actor.toLowerCase().includes(q) ||
      log.targetRoleName.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.changedField.toLowerCase().includes(q)
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-6 max-h-[85vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0866D9]">
              <History className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                Nhật ký thay đổi phân quyền & vai trò
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Ghi nhận tất cả các thao tác cập nhật cấu hình bảo mật và phân quyền hệ thống.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Search */}
        <div className="relative my-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo người thực hiện, vai trò, hành động..."
            className="pl-9 h-9 text-xs"
          />
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto rounded-lg border border-slate-200/90 dark:border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10">
              <tr className="border-b border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                <th className="py-2.5 px-3 min-w-[130px]">Thời gian</th>
                <th className="py-2.5 px-3 min-w-[140px]">Người thực hiện</th>
                <th className="py-2.5 px-3 min-w-[110px]">Hành động</th>
                <th className="py-2.5 px-3 min-w-[130px]">Vai trò</th>
                <th className="py-2.5 px-3 min-w-[150px]">Nội dung thay đổi</th>
                <th className="py-2.5 px-3 min-w-[170px]">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-400 dark:text-slate-500"
                  >
                    Không có nhật ký nào phù hợp
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                      <div>{log.actor}</div>
                      <span className="text-[10px] text-slate-400 uppercase font-mono">
                        {log.actorRole}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/50">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300">
                      {log.targetRoleName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {log.changedField}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-400 line-through">
                          {log.previousValue}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {log.newValue}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
