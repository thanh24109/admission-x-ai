"use client";

import React from "react";
import { History, ArrowRight } from "lucide-react";
import { RoleAuditLog } from "@/types/role";

interface RoleAuditLogTabProps {
  roleName: string;
  auditLogs: RoleAuditLog[];
}

export function RoleAuditLogTab({
  roleName,
  auditLogs,
}: RoleAuditLogTabProps) {
  return (
    <div className="space-y-3 pt-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Lịch sử thay đổi quyền & cấu hình của vai trò &quot;{roleName}&quot;
        </h4>
        <span className="text-[11px] text-slate-400">
          Tổng số: <strong>{auditLogs.length}</strong> sự kiện
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200/90 dark:border-slate-800">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 font-medium">
              <th className="py-2.5 px-3 min-w-[130px]">Thời gian</th>
              <th className="py-2.5 px-3 min-w-[130px]">Người thực hiện</th>
              <th className="py-2.5 px-3 min-w-[120px]">Hành động</th>
              <th className="py-2.5 px-3 min-w-[150px]">Nội dung thay đổi</th>
              <th className="py-2.5 px-3 min-w-[180px]">Giá trị</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {auditLogs.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-12 text-center text-slate-400 dark:text-slate-500"
                >
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <History className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                    <span>Chưa có nhật ký thay đổi nào cho vai trò này</span>
                  </div>
                </td>
              </tr>
            ) : (
              auditLogs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {/* Timestamp */}
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {log.timestamp}
                  </td>

                  {/* Actor */}
                  <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                    <div>{log.actor}</div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">
                      {log.actorRole}
                    </div>
                  </td>

                  {/* Action */}
                  <td className="py-2.5 px-3">
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/50">
                      {log.action}
                    </span>
                  </td>

                  {/* Changed Field */}
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                    {log.changedField}
                  </td>

                  {/* Previous -> New Value */}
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
    </div>
  );
}
