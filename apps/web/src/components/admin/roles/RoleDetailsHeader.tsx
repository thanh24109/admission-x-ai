"use client";

import React from "react";
import { Pencil } from "lucide-react";
import { Role } from "@/types/role";
import { RoleIcon } from "./RoleIcon";
import { Button } from "@/components/ui/button";

interface RoleDetailsHeaderProps {
  role: Role;
  onEdit: () => void;
}

export function RoleDetailsHeader({ role, onEdit }: RoleDetailsHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
      <div className="flex items-start gap-3.5">
        <RoleIcon
          iconType={role.iconType}
          colorClass={role.colorClass}
          size="md"
          className="mt-0.5"
        />
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {role.name}
            </h3>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {role.code}
            </span>
            {role.status === "active" ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Đang hoạt động</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/50">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                <span>Đã tạm khóa</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl">
            {role.description}
          </p>
        </div>
      </div>

      <Button
        variant="outline"
        onClick={onEdit}
        className="h-8 px-3 gap-1.5 text-xs font-medium border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0 self-start"
      >
        <Pencil className="w-3.5 h-3.5 text-slate-500" />
        <span>Chỉnh sửa</span>
      </Button>
    </div>
  );
}
