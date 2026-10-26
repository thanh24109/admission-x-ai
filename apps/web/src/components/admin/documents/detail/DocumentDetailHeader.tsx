"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileText,
  FileCode,
  FileSpreadsheet,
  Presentation,
  ImageIcon,
  Download,
  Eye,
  MoreVertical,
  Edit,
  RotateCw,
  Trash2,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Calendar,
  User,
  HardDrive,
  Layers,
} from "lucide-react";
import { KnowledgeDocument, KnowledgeDocumentFileType } from "@/types/knowledgeDocument";
import { KnowledgeStatusBadge } from "@/components/admin/knowledge/KnowledgeStatusBadge";
import { formatFileSize, getDocumentTitle } from "@/data/knowledgeDocumentsMock";

interface DocumentDetailHeaderProps {
  document: KnowledgeDocument;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onReprocess: () => void;
  onDeleteClick: () => void;
  onEditClick: () => void;
  isReprocessing?: boolean;
  /** Real documents: open the preview dialog / download through the API. */
  onViewClick?: () => void;
  onDownloadClick?: () => void;
  /** Deleting is ADMIN only on the API. */
  canDelete?: boolean;
}

export function DocumentDetailHeader({
  document,
  activeTab,
  onTabChange,
  onReprocess,
  onDeleteClick,
  onEditClick,
  isReprocessing = false,
  onViewClick,
  onDownloadClick,
  canDelete = true,
}: DocumentDetailHeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const getFileIcon = (type: KnowledgeDocumentFileType | null) => {
    switch (type) {
      case "pdf":
        return (
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/40 flex items-center justify-center shrink-0 text-rose-500 shadow-xs">
            <FileText className="w-6 h-6" />
          </div>
        );
      case "doc":
      case "docx":
        return (
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0 text-blue-500 shadow-xs">
            <FileCode className="w-6 h-6" />
          </div>
        );
      case "xlsx":
        return (
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center shrink-0 text-emerald-500 shadow-xs">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
        );
      case "pptx":
        return (
          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/40 flex items-center justify-center shrink-0 text-orange-500 shadow-xs">
            <Presentation className="w-6 h-6" />
          </div>
        );
      case "jpg":
      case "png":
        return (
          <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-100 dark:border-violet-900/40 flex items-center justify-center shrink-0 text-violet-500 shadow-xs">
            <ImageIcon className="w-6 h-6" />
          </div>
        );
      default:
        return (
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500 shadow-xs">
            <FileText className="w-6 h-6" />
          </div>
        );
    }
  };

  const handleDownload = () => {
    if (onDownloadClick) {
      onDownloadClick();
      return;
    }
    const url = document.fileUrl || "/asset/sample-academic-document.pdf";
    const link = window.document.createElement("a");
    link.href = url;
    link.download = document.filename;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* 1. Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]"
      >
        <Link
          href="/admin"
          className="hover:text-[#0866F5] dark:hover:text-[#238BFF] transition-colors"
        >
          Tổng quan
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link
          href="/admin/documents"
          className="hover:text-[#0866F5] dark:hover:text-[#238BFF] transition-colors"
        >
          Kho tri thức RAG
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link
          href="/admin/documents"
          className="hover:text-[#0866F5] dark:hover:text-[#238BFF] transition-colors"
        >
          Nguồn tri thức
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-[#07164F] dark:text-white truncate max-w-[280px] sm:max-w-[420px]">
          {getDocumentTitle(document)}
        </span>
      </nav>

      {/* 2. Main Document Hero Card */}
      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left: Icon + Title + Meta badges */}
          <div className="flex items-start gap-4 min-w-0 flex-1">
            {getFileIcon(document.fileType)}

            <div className="space-y-2 min-w-0 flex-1">
              {/* Title & Status Badge */}
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#07164F] dark:text-white tracking-tight leading-snug break-words">
                  {getDocumentTitle(document)}
                </h1>
                <KnowledgeStatusBadge status={document.status} />
              </div>

              {/* Description */}
              {document.description && (
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] line-clamp-2 max-w-4xl">
                  {document.description}
                </p>
              )}

              {/* Metadata Pills Row */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0866F5] dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 text-[11px] font-semibold">
                    {document.categoryName}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Ngày tải: {document.uploadedAt}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Người tải: {document.uploadedBy ?? "Phòng Đào tạo (Admin)"}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                  <span>Định dạng: <strong className="uppercase font-mono">{document.fileType}</strong></span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>Dung lượng: {formatFileSize(document.fileSizeBytes)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-center">
            {/* Action 1: Xem tài liệu (Switches to viewer/chunks tab) */}
            <button
              type="button"
              onClick={() => (onViewClick ? onViewClick() : onTabChange("chunks"))}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-xs ${
                activeTab === "chunks" || activeTab === "citations"
                  ? "bg-[#0866F5] text-white hover:bg-[#0756B5]"
                  : "bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/80 dark:border-blue-800/40"
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>Xem tài liệu</span>
            </button>

            {/* Action 2: Tải xuống */}
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
              title="Tải tệp tin về máy tính"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Tải xuống</span>
            </button>

            {/* Action 3: Thao tác Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                title="Các thao tác khác"
              >
                <span>Thao tác</span>
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setDropdownOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-1.5 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1730] shadow-xl z-50 py-1.5 text-left animate-in fade-in duration-100">
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onEditClick();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5 text-blue-500" />
                      <span>Chỉnh sửa metadata</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onTabChange("processing");
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-amber-500" />
                      <span>Xem tiến trình xử lý</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onTabChange("extracted");
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-purple-500" />
                      <span>Xem nội dung trích xuất</span>
                    </button>

                    <button
                      type="button"
                      disabled={isReprocessing}
                      onClick={() => {
                        setDropdownOpen(false);
                        onReprocess();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RotateCw className={`w-3.5 h-3.5 text-emerald-500 ${isReprocessing ? "animate-spin" : ""}`} />
                      <span>{isReprocessing ? "Đang xử lý lại..." : "Xử lý lại (Reprocess)"}</span>
                    </button>

                    {canDelete && (
                      <>
                        <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                        <button
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            onDeleteClick();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa tài liệu</span>
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
