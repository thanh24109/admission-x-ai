"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  FileText,
  FileCode,
  FileSpreadsheet,
  Presentation,
  ImageIcon,
  Eye,
  Download,
  MoreVertical,
  Edit,
  FolderSync,
  Trash2,
  AlertCircle,
  ExternalLink,
  RotateCw,
  Activity,
  Boxes,
} from "lucide-react";
import {
  KnowledgeDocument,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import { formatFileSize, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { KnowledgeStatusBadge } from "./KnowledgeStatusBadge";

// Height of the actions menu with every item shown (px), used to decide whether it opens upwards.
const MENU_MAX_HEIGHT = 300;

interface KnowledgeDocumentRowProps {
  document: KnowledgeDocument;
  isSelected: boolean;
  onSelectRow: (id: string, selected: boolean) => void;
  onPreview: (doc: KnowledgeDocument) => void;
  onDownload: (doc: KnowledgeDocument) => void;
  onEdit: (doc: KnowledgeDocument) => void;
  onChangeCategory: (doc: KnowledgeDocument) => void;
  onDelete: (doc: KnowledgeDocument) => void;
  onReprocess: (doc: KnowledgeDocument) => void;
  canDelete: boolean;
}

export function KnowledgeDocumentRow({
  document,
  isSelected,
  onSelectRow,
  onPreview,
  onDownload,
  onEdit,
  onChangeCategory,
  onDelete,
  onReprocess,
  canDelete,
}: KnowledgeDocumentRowProps) {
  const canReprocess = document.status === "indexed" || document.status === "failed";
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<React.CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Fixed position next to the trigger; opens upwards when there is not enough room below.
  const toggleDropdown = () => {
    if (dropdownOpen) {
      setDropdownOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const right = window.innerWidth - rect.right;
    const openUp = window.innerHeight - rect.bottom < MENU_MAX_HEIGHT && rect.top > MENU_MAX_HEIGHT;
    setMenuPosition(
      openUp
        ? { right, bottom: window.innerHeight - rect.top + 4 }
        : { right, top: rect.bottom + 4 }
    );
    setDropdownOpen(true);
  };

  // The menu does not follow the page: close it on scroll, resize or Escape.
  useEffect(() => {
    if (!dropdownOpen) return;
    const close = () => setDropdownOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen]);

  const getFileIcon = (type: KnowledgeDocumentFileType | null) => {
    switch (type) {
      case "pdf":
        return (
          <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/30 flex items-center justify-center shrink-0 text-rose-500">
            <FileText className="w-5 h-5" />
          </div>
        );
      case "doc":
      case "docx":
        return (
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/30 flex items-center justify-center shrink-0 text-blue-500">
            <FileCode className="w-5 h-5" />
          </div>
        );
      case "xlsx":
        return (
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/30 flex items-center justify-center shrink-0 text-emerald-500">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
        );
      case "pptx":
        return (
          <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/30 flex items-center justify-center shrink-0 text-orange-500">
            <Presentation className="w-5 h-5" />
          </div>
        );
      case "jpg":
      case "png":
        return (
          <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-100 dark:border-violet-900/30 flex items-center justify-center shrink-0 text-violet-500">
            <ImageIcon className="w-5 h-5" />
          </div>
        );
      default:
        return (
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-400">
            <FileText className="w-5 h-5" />
          </div>
        );
    }
  };

  return (
    <tr
      className={`border-b border-[#E3ECF8]/70 dark:border-[#1E3250]/70 hover:bg-slate-50/70 dark:hover:bg-[#0c1c38]/60 transition-colors text-xs ${
        isSelected ? "bg-blue-50/40 dark:bg-blue-950/20" : ""
      }`}
    >
      {/* 1. Checkbox */}
      <td className="p-4 w-10 text-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelectRow(document.id, e.target.checked)}
          aria-label={`Chọn tài liệu ${getDocumentTitle(document)}`}
          className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-[#0866F5] focus:ring-[#0866F5] cursor-pointer accent-[#0866F5]"
        />
      </td>

      {/* 2. Tài liệu (Icon + Filename + Description) */}
      <td className="py-4 px-3 max-w-[340px]">
        <div className="flex items-start gap-3">
          {getFileIcon(document.fileType)}
          <div className="min-w-0 flex-1">
            <Link
              href={
                document.status === "processing"
                  ? `/admin/documents/${document.id}?tab=processing`
                  : `/admin/documents/${document.id}`
              }
              className="font-bold text-sm text-[#07164F] dark:text-white truncate hover:text-[#0866F5] dark:hover:text-blue-400 transition-colors cursor-pointer block"
              title={getDocumentTitle(document)}
            >
              {getDocumentTitle(document)}
            </Link>
            {document.title && (
              <p
                className="text-[11px] text-[#94A3B8] dark:text-[#64748B] truncate mt-0.5"
                title={document.filename}
              >
                {document.filename}
              </p>
            )}
            {document.description && (
              <p
                className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-1 mt-0.5"
                title={document.description}
              >
                {document.description}
              </p>
            )}
            {document.status === "failed" && document.errorMessage && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{document.errorMessage}</span>
              </p>
            )}
          </div>
        </div>
      </td>

      {/* 3. Danh mục */}
      <td className="py-4 px-3 whitespace-nowrap">
        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071328] text-slate-700 dark:text-slate-300">
          {document.categoryName}
        </span>
      </td>

      {/* 4. Định dạng */}
      <td className="py-4 px-3 whitespace-nowrap">
        <span className="inline-block font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
          {document.fileType}
        </span>
      </td>

      {/* 5. Kích thước */}
      <td className="py-4 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium">
        {formatFileSize(document.fileSizeBytes)}
      </td>

      {/* 6. Trạng thái */}
      <td className="py-4 px-3 whitespace-nowrap">
        <Link
          href={
            document.status === "processing" || document.status === "failed"
              ? `/admin/documents/${document.id}?tab=processing`
              : `/admin/documents/${document.id}?tab=chunks`
          }
          className="inline-block hover:opacity-85 transition-opacity"
          title={
            document.status === "processing"
              ? "Xem tiến trình xử lý"
              : "Xem các chunk trích xuất"
          }
        >
          <KnowledgeStatusBadge status={document.status} />
        </Link>
      </td>

      {/* 7. Ngày tải lên */}
      <td className="py-4 px-3 whitespace-nowrap text-[#64748B] dark:text-[#94A3B8]">
        {document.uploadedAt}
      </td>

      {/* 8. Thao tác */}
      <td className="py-4 px-3 text-right whitespace-nowrap">
        <div className="relative inline-flex items-center justify-end gap-1">
          {/* Quick Preview -> opens the original file in a new tab */}
          <button
            type="button"
            onClick={() => onPreview(document)}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-[#0866F5] hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center transition-colors cursor-pointer"
            title="Xem tài liệu"
            aria-label={`Xem tệp ${getDocumentTitle(document)}`}
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Quick Download */}
          <button
            type="button"
            onClick={() => onDownload(document)}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-center transition-colors cursor-pointer"
            title="Tải tệp về máy"
            aria-label={`Tải về ${getDocumentTitle(document)}`}
          >
            <Download className="w-4 h-4" />
          </button>

          {/* More Actions Dropdown Trigger */}
          <div className="relative">
            <button
              ref={triggerRef}
              type="button"
              onClick={toggleDropdown}
              aria-haspopup="menu"
              aria-expanded={dropdownOpen}
              className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              title="Thao tác khác"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Rendered in <body>: the table's overflow container would otherwise clip it. */}
            {dropdownOpen && menuPosition && createPortal(
              <>
                {/* Backdrop to close */}
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDropdownOpen(false)}
                />

                <div
                  role="menu"
                  style={menuPosition}
                  className="fixed w-56 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1730] shadow-xl z-50 py-1 text-left animate-in fade-in duration-100"
                >
                  <Link
                    href={`/admin/documents/${document.id}`}
                    onClick={() => setDropdownOpen(false)}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    <span>Xem chi tiết tài liệu</span>
                  </Link>

                  <Link
                    href={`/admin/documents/${document.id}?tab=processing`}
                    onClick={() => setDropdownOpen(false)}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5 text-amber-500" />
                    <span>Xem tiến trình xử lý</span>
                  </Link>

                  <Link
                    href={`/admin/documents/${document.id}?tab=chunks`}
                    onClick={() => setDropdownOpen(false)}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Boxes className="w-3.5 h-3.5 text-purple-500" />
                    <span>Kiểm tra nội dung & Trích dẫn</span>
                  </Link>

                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onEdit(document);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5 text-blue-500" />
                    <span>Chỉnh sửa thông tin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onChangeCategory(document);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <FolderSync className="w-3.5 h-3.5 text-amber-500" />
                    <span>Thay đổi danh mục</span>
                  </button>

                  {canReprocess && (
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onReprocess(document);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Xử lý lại</span>
                    </button>
                  )}

                  {canDelete && (
                    <>
                      <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          onDelete(document);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa tài liệu</span>
                      </button>
                    </>
                  )}
                </div>
              </>,
              window.document.body
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
