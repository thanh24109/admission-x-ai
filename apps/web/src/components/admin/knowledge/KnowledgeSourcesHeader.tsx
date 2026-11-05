"use client";

import React from "react";
import Link from "next/link";
import { Activity, Upload } from "lucide-react";

interface KnowledgeSourcesHeaderProps {
  onUploadClick: () => void;
  /** Documents being processed right now, shown on the queue shortcut. */
  processingCount: number;
}

export function KnowledgeSourcesHeader({
  onUploadClick,
  processingCount,
}: KnowledgeSourcesHeaderProps) {
  return (
    <div className="space-y-3">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]"
      >
        <Link href="/admin" className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors">
          Tổng quan
        </Link>
        <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
        <Link
          href="/admin/documents"
          className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors"
        >
          Kho tri thức RAG
        </Link>
        <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
        <span aria-current="page" className="font-medium text-[#07164F] dark:text-[#F1F6FF]">
          Nguồn tri thức
        </span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] lg:text-[30px] font-bold text-[#07164F] dark:text-white tracking-tight leading-tight">
            Nguồn tri thức
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
            Quản lý các tài liệu học vụ dùng để xây dựng kho tri thức cho hệ thống RAG. Chỉ tài liệu{" "}
            <strong className="font-semibold text-emerald-600 dark:text-emerald-400">Đã index</strong>{" "}
            mới được dùng để trả lời.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/documents/queue"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
          >
            <Activity className="w-4 h-4" />
            <span>Hàng đợi xử lý</span>
            {processingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800/40 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-[11px] font-semibold">
                {processingCount.toLocaleString("vi-VN")} đang xử lý
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={onUploadClick}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Tải tài liệu lên</span>
          </button>
        </div>
      </div>
    </div>
  );
}
