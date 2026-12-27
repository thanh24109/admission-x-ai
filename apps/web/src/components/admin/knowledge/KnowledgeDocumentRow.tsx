"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Eye,
  Download,
  MoreVertical,
  Edit,
  FolderSync,
  Trash2,
  ExternalLink,
  RotateCw,
  Activity,
  Boxes,
  Link2,
  Loader2,
  Lock,
  ScanText,
} from "lucide-react";
import { KnowledgeDocument, ValidityTone } from "@/types/knowledgeDocument";
import { formatFileSize, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import {
  KNOWLEDGE_STATUS_META,
  KnowledgeStatusBadge,
  PIPELINE_STAGE_META,
  SAMPLE_STAGE_META,
} from "./KnowledgeStatusBadge";
import { canStartExtraction, extractActionLabel, pipelineStage } from "@/lib/ingestion";
import { isImported } from "@/lib/knowledgeDocuments";

const META_VALIDITY: Record<string, { label: string; className: string }> = {
  in_force: { label: "Còn hiệu lực", className: "text-emerald-600 dark:text-emerald-400" },
  transitional: { label: "Chuyển tiếp", className: "text-sky-600 dark:text-sky-400" },
  to_verify: { label: "Cần kiểm tra", className: "text-amber-600 dark:text-amber-400" },
  superseded: { label: "Hết hiệu lực", className: "text-slate-500 dark:text-slate-400" },
};
const META_TYPES: Record<string, string> = { regulation: "Quy định", guide: "Hướng dẫn", form: "Biểu mẫu" };

function cohortText(from?: number, to?: number): string | undefined {
  if (from === undefined && to === undefined) return undefined;
  if (!from) return `Khóa D${to} trở về trước`;
  if (to === undefined || to >= 99) return `Từ khóa D${from}`;
  return `Khóa D${from}–D${to}`;
}
import { FileTypeLabelTile } from "./FileTypeTile";

const VALIDITY_TONE: Record<ValidityTone, string> = {
  ok: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  expired: "text-slate-500 dark:text-slate-400",
  missing: "text-rose-600 dark:text-rose-400",
};

// Height of the actions menu with every item shown (px), used to decide whether it opens upwards.
const MENU_MAX_HEIGHT = 340;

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
  /** Starting an extraction is ADMIN only (documents from the API). */
  canExtract?: boolean;
  onExtract?: (doc: KnowledgeDocument) => void;
  /** The extraction request of this row is being sent. */
  isExtracting?: boolean;
  /** Show the sample columns (type, validity, chunks) of the design. */
  withSample?: boolean;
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
  canExtract = false,
  onExtract,
  isExtracting = false,
  withSample = false,
}: KnowledgeDocumentRowProps) {
  const pipeline = document.pipeline;
  const stage = pipeline ? pipelineStage(pipeline) : undefined;
  // Documents from the API run the extraction pipeline; sample documents keep "Xử lý lại".
  const canReprocess = !pipeline && (document.status === "indexed" || document.status === "failed");
  const meta = document.meta;
  // Imported EPU documents change only by importing again: no edit, move, extraction or delete.
  const imported = isImported(document);
  const showExtract =
    !imported && canExtract && onExtract !== undefined && canStartExtraction(document.fileType, pipeline);
  const extractLabel = extractActionLabel(pipeline);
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

  const title = getDocumentTitle(document);
  const sample = document.sample;
  const fileFacts = (
    sample
      ? [
          sample.docNumber ? `Số ${sample.docNumber}` : document.filename,
          `${document.fileType?.toUpperCase() ?? ""} ${formatFileSize(document.fileSizeBytes)}`.trim(),
          sample.pageCount ? `${sample.pageCount} trang` : null,
        ]
      : [
          meta?.issuingNumber ? `Số ${meta.issuingNumber}` : document.title ? document.filename : null,
          document.fileType?.toUpperCase(),
          formatFileSize(document.fileSizeBytes),
          pipeline?.pageCount ? `${pipeline.pageCount} trang` : null,
        ]
  )
    .filter(Boolean)
    .join(" · ");
  const isFailure = stage ? stage.endsWith("failed") || stage === "rejected" : document.status === "failed";
  const statusNote =
    isFailure && document.errorMessage
      ? document.errorMessage
      : stage
        ? PIPELINE_STAGE_META[stage].note
        : sample?.progress?.note ??
          sample?.statusNote ??
          (sample?.stage ? SAMPLE_STAGE_META[sample.stage] : KNOWLEDGE_STATUS_META[document.status]).note;

  return (
    <tr
      className={`border-b border-[#E3ECF8]/70 dark:border-[#1E3250]/70 hover:bg-slate-50/70 dark:hover:bg-[#0c1c38]/60 transition-colors text-xs align-top ${
        isSelected ? "bg-blue-50/40 dark:bg-blue-950/20" : ""
      }`}
    >
      <td className="p-4 w-10 text-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelectRow(document.id, e.target.checked)}
          aria-label={`Chọn tài liệu ${title}`}
          className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 cursor-pointer accent-[#0866F5]"
        />
      </td>

      {/* Tài liệu */}
      <td className="py-4 px-3 max-w-[420px]">
        <div className="flex items-start gap-3">
          <FileTypeLabelTile type={document.fileType} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <Link
              href={`/admin/documents/${document.id}?tab=overview`}
              className="block font-semibold text-sm leading-snug text-[#07164F] dark:text-white hover:text-[#0866F5] dark:hover:text-blue-400 transition-colors line-clamp-2"
              title={title}
            >
              {title}
            </Link>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate" title={fileFacts}>
              {fileFacts}
            </p>
            {imported && (
              <p
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]"
                title="Chỉ thay đổi bằng cách nhập lại kho văn bản (npm run import:epu-corpus)"
              >
                <Lock aria-hidden="true" className="w-3 h-3" />
                Kho văn bản EPU · chỉ xem
              </p>
            )}
            {sample?.relation && (
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0866F5] dark:text-blue-400">
                <Link2 aria-hidden="true" className="w-3 h-3" />
                {sample.relation}
              </p>
            )}
            {document.description && (
              <p
                className="text-xs text-[#94A3B8] dark:text-[#64748B] line-clamp-1"
                title={document.description}
              >
                {document.description}
              </p>
            )}
          </div>
        </div>
      </td>

      {/* Danh mục */}
      <td className="py-4 px-3 whitespace-nowrap">
        {sample ? (
          <p className="mb-1 text-xs font-semibold text-[#07164F] dark:text-white">{sample.docType}</p>
        ) : (
          meta?.docType && (
            <p className="mb-1 text-xs font-semibold text-[#07164F] dark:text-white">{META_TYPES[meta.docType]}</p>
          )
        )}
        <span className="inline-block px-2.5 py-0.5 rounded-full border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 text-xs font-semibold">
          {document.categoryName}
        </span>
      </td>

      {/* Hiệu lực (sample documents only) */}
      {withSample && (
        <td className="py-4 px-3 whitespace-nowrap">
          {sample ? (
            <>
              <p className="text-xs font-medium text-[#07164F] dark:text-white">{sample.validity.label}</p>
              <p className={`text-[11px] font-medium ${VALIDITY_TONE[sample.validity.tone]}`}>
                {sample.validity.note}
              </p>
            </>
          ) : meta ? (
            <div className="max-w-[180px] whitespace-normal" title={meta.validityNote}>
              <p className={`text-xs font-semibold ${META_VALIDITY[meta.validity].className}`}>
                {META_VALIDITY[meta.validity].label}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {cohortText(meta.cohortFrom, meta.cohortTo) ?? (meta.issuedOn ? `Ban hành ${meta.issuedOn}` : "—")}
              </p>
            </div>
          ) : (
            <span className="text-[#94A3B8]">—</span>
          )}
        </td>
      )}

      {/* Trạng thái */}
      <td className="py-4 px-3 w-[240px]">
        <div className="flex flex-col items-start gap-1.5">
          <Link
            href={`/admin/documents/${document.id}?tab=processing`}
            className="hover:opacity-85 transition-opacity"
            title="Xem tiến trình xử lý"
          >
            <KnowledgeStatusBadge status={document.status} stage={sample?.stage} pipelineStage={stage} />
          </Link>
          {sample?.progress && (
            <div
              role="progressbar"
              aria-valuenow={sample.progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ xử lý"
              className="w-full max-w-[200px] h-1.5 rounded-full bg-blue-100 dark:bg-blue-950/60 overflow-hidden"
            >
              <span className="block h-full rounded-full bg-[#0866F5]" style={{ width: `${sample.progress.percent}%` }} />
            </div>
          )}
          <p
            className={`text-[11px] leading-snug ${
              isFailure
                ? "font-medium text-rose-600 dark:text-rose-400"
                : "text-[#64748B] dark:text-[#94A3B8]"
            }`}
          >
            {statusNote}
          </p>
          {showExtract && (stage === "uploaded" || isFailure) && (
            <button
              type="button"
              onClick={() => onExtract?.(document)}
              disabled={isExtracting}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                isFailure
                  ? "border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#071328] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  : "border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#071328] text-[#0866F5] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
              }`}
            >
              {isExtracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ScanText className="w-3 h-3" />}
              {extractLabel}
            </button>
          )}
          {!pipeline && document.status === "failed" && (
            <button
              type="button"
              onClick={() => onReprocess(document)}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#071328] text-rose-600 dark:text-rose-400 text-[11px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              Xử lý lại
            </button>
          )}
        </div>
      </td>

      {/* Chunk (sample documents only) */}
      {withSample && (
        <td className="py-4 px-3 text-right tabular-nums font-semibold text-[#07164F] dark:text-white">
          {sample?.chunks ??
            (meta && meta.chunkCount > 0 ? meta.chunkCount : <span className="font-normal text-[#94A3B8]">—</span>)}
        </td>
      )}

      {/* Ngày tải lên */}
      <td className="py-4 px-3 whitespace-nowrap text-[#64748B] dark:text-[#94A3B8]">
        {sample?.updatedAt ?? document.uploadedAt}
      </td>

      {/* Thao tác */}
      <td className="py-4 px-3 text-right whitespace-nowrap">
        <div className="relative inline-flex items-center justify-end gap-1">
          {/* Opens the preview dialog */}
          <button
            type="button"
            onClick={() => onPreview(document)}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-[#0866F5] hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-center transition-colors cursor-pointer"
            title="Xem tài liệu"
            aria-label={`Xem tệp ${title}`}
          >
            <Eye className="w-4 h-4" />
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
                    href={`/admin/documents/${document.id}?tab=overview`}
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
                    <span>Xử lý &amp; nhật ký</span>
                  </Link>

                  <Link
                    href={`/admin/documents/${document.id}?tab=chunks`}
                    onClick={() => setDropdownOpen(false)}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Boxes className="w-3.5 h-3.5 text-purple-500" />
                    <span>Chunk &amp; kiểm thử truy xuất</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onDownload(document);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Tải tệp về máy</span>
                  </button>

                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />

                  {imported ? (
                    <p className="flex items-start gap-2 px-3.5 py-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400 whitespace-normal">
                      <Lock className="mt-0.5 w-3.5 h-3.5 shrink-0" />
                      <span>Tài liệu nhập từ kho văn bản EPU: chỉ thay đổi bằng cách nhập lại kho.</span>
                    </p>
                  ) : (
                    <>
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
                    </>
                  )}

                  {showExtract && (
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onExtract?.(document);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <ScanText className="w-3.5 h-3.5 text-[#0866F5]" />
                      <span>{extractLabel}</span>
                    </button>
                  )}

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

                  {canDelete && !imported && (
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
