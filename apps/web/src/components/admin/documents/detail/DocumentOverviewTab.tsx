"use client";

import React from "react";
import {
  FileText,
  Activity,
  Boxes,
  Database,
  Calendar,
  CheckCircle2,
  Tag,
  ArrowRight,
  ShieldCheck,
  Cpu,
  Layers,
} from "lucide-react";
import { KnowledgeDocument, KnowledgeDocumentStatus } from "@/types/knowledgeDocument";
import { DocumentProcessingDetails } from "@/types/documentProcessing";
import { formatFileSize } from "@/data/knowledgeDocumentsMock";

interface DocumentOverviewTabProps {
  document: KnowledgeDocument;
  processing: DocumentProcessingDetails;
  onNavigateTab: (tab: string) => void;
  /**
   * The document comes from the API. There is no processing pipeline yet, so the status comes
   * from the document and page/chunk/vector counts are not known.
   */
  isLive?: boolean;
}

const LIVE_STATUS_LABEL: Record<KnowledgeDocumentStatus, string> = {
  pending: "Chờ xử lý",
  processing: "Đang xử lý",
  indexed: "Sẵn sàng tra cứu",
  failed: "Cần xử lý lại",
};
const UNKNOWN_COUNT = "Chưa có";

export function DocumentOverviewTab({
  document,
  processing,
  onNavigateTab,
  isLive = false,
}: DocumentOverviewTabProps) {
  return (
    <div className="space-y-6">
      {/* 1. Quick Stats Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-medium block">
              Trạng thái RAG
            </span>
            <span className="text-base font-extrabold text-[#07164F] dark:text-white mt-1 block">
              {isLive
                ? LIVE_STATUS_LABEL[document.status]
                : processing.status === "completed"
                ? "Sẵn sàng tra cứu"
                : processing.status === "running"
                ? "Đang xử lý (68%)"
                : processing.status === "failed"
                ? "Cần xử lý lại"
                : "Chờ kích hoạt"}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-[#238BFF] flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-medium block">
              Tổng số trang
            </span>
            <span
              className={`text-base font-extrabold text-[#07164F] dark:text-white mt-1 block ${isLive ? "" : "font-mono"}`}
            >
              {isLive ? UNKNOWN_COUNT : `${processing.metrics.totalPages} trang`}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-medium block">
              Chunks phân mảnh
            </span>
            <span
              className={`text-base font-extrabold text-[#07164F] dark:text-white mt-1 block ${isLive ? "" : "font-mono"}`}
            >
              {isLive ? UNKNOWN_COUNT : `${processing.metrics.chunkCount} chunks`}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-medium block">
              Vector Database
            </span>
            <span
              className={`text-base font-extrabold text-[#07164F] dark:text-white mt-1 block ${isLive ? "" : "font-mono"}`}
            >
              {isLive ? UNKNOWN_COUNT : `${processing.metrics.indexedVectorCount} vectors`}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. Main Content Split: Description & Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
            <h3 className="font-extrabold text-sm sm:text-base text-[#07164F] dark:text-white">
              Tóm tắt nội dung văn bản
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {document.description ||
                (isLive
                  ? "Chưa có mô tả. Có thể bổ sung bằng Thao tác → Chỉnh sửa metadata."
                  : "Tài liệu học vụ chính thức ban hành bởi Trường Đại học Điện lực (EPU), dùng làm căn cứ pháp lý và căn nguyên dữ liệu phục vụ hệ thống trả lời tự động cho sinh viên.")}
            </p>

            {document.keywords && document.keywords.length > 0 && (
              <div className="pt-2">
                <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] block mb-2">
                  Từ khóa tra cứu liên quan:
                </span>
                <div className="flex flex-wrap gap-2">
                  {document.keywords.map((kw, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick navigation actions */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-3">
            <h3 className="font-extrabold text-sm text-[#07164F] dark:text-white">
              Lối tắt nhanh
            </h3>

            <button
              type="button"
              onClick={() => onNavigateTab("processing")}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0c1c38] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 text-[#0866F5]" />
                <span>Tiến trình xử lý chi tiết (UI 5)</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab("chunks")}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0c1c38] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5">
                <Boxes className="w-4 h-4 text-purple-600" />
                <span>Xem tài liệu & Trích dẫn (UI 6)</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab("logs")}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0c1c38] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Nhật ký xử lý hệ thống</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
