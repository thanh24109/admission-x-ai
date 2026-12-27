"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, Eye, MoreVertical, Pencil, RotateCw, ScanText, Trash2 } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { DocumentPipelineDetails } from "@/types/documentPipeline";
import { KnowledgeStatusBadge } from "@/components/admin/knowledge/KnowledgeStatusBadge";
import { FileTypeIconTile } from "@/components/admin/knowledge/FileTypeTile";
import { formatFileSize, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { lifecycleFromStatus } from "@/lib/documentLifecycle";
import { pipelineStage } from "@/lib/ingestion";
import { cn } from "@/lib/utils";
import { DocumentLifecycleStrip } from "./DocumentLifecycleStrip";
import { ACTIVE_STATE_TONE, activeStateLabel } from "./activeStateMeta";

interface DocumentDetailHeaderProps {
  document: KnowledgeDocument;
  /** Sample pipeline of a mock document; null for documents from the API. */
  pipeline: DocumentPipelineDetails | null;
  onView: () => void;
  onEdit: () => void;
  onReprocess: () => void;
  onDownload: () => void;
  onDelete: () => void;
  isReprocessing?: boolean;
  /** Deleting is ADMIN only on the API. */
  canDelete?: boolean;
  /** Replaces the default actions, e.g. while a run is in progress or needs review. */
  actions?: React.ReactNode;
  /**
   * Documents from the API: the main action starts an extraction ("Trích xuất" /
   * "Trích xuất lại"); absent when the user cannot start one.
   */
  extractLabel?: string;
  /** Imported EPU documents: no metadata edit (they change only by importing again). */
  readOnly?: boolean;
}

const SECONDARY_BUTTON =
  "inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold shadow-xs transition-colors cursor-pointer";

export function DocumentDetailHeader({
  document,
  pipeline,
  onView,
  onEdit,
  onReprocess,
  onDownload,
  onDelete,
  isReprocessing = false,
  canDelete = true,
  actions,
  extractLabel,
  readOnly = false,
}: DocumentDetailHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const title = getDocumentTitle(document);
  const facts = pipeline?.facts;
  const currentVersion = pipeline?.versions.find((version) => version.isCurrent);
  const active = pipeline?.active;
  const tone = active ? ACTIVE_STATE_TONE[active.kind] : null;
  const livePipeline = document.pipeline;
  const canReprocess = livePipeline
    ? extractLabel !== undefined
    : document.status === "indexed" || document.status === "failed";
  const pageCount = facts?.pageCount ?? livePipeline?.pageCount;
  const fileFacts = [
    document.fileType?.toUpperCase(),
    formatFileSize(document.fileSizeBytes),
    pageCount ? `${pageCount} trang` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
        <Link href="/admin" className="hover:text-[#0866F5] dark:hover:text-[#238BFF] transition-colors">
          Tổng quan
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link href="/admin/documents" className="hover:text-[#0866F5] dark:hover:text-[#238BFF] transition-colors">
          Kho tri thức RAG
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link href="/admin/documents" className="hover:text-[#0866F5] dark:hover:text-[#238BFF] transition-colors">
          Nguồn tri thức
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span aria-current="page" className="font-semibold text-[#07164F] dark:text-white truncate max-w-[280px] sm:max-w-[420px]">
          {title}
        </span>
      </nav>

      <section className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-start gap-4 lg:gap-6">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <FileTypeIconTile type={document.fileType} />
            <div className="min-w-0 flex-1 space-y-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-[#07164F] dark:text-white break-words">
                {title}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                {active && tone ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap",
                      tone.badge
                    )}
                  >
                    <span aria-hidden="true" className={cn("w-1.5 h-1.5 rounded-full", tone.dot)} />
                    {activeStateLabel(active)}
                  </span>
                ) : (
                  <KnowledgeStatusBadge
                    status={document.status}
                    stage={document.sample?.stage}
                    pipelineStage={livePipeline ? pipelineStage(livePipeline) : undefined}
                  />
                )}
                <span className="px-2.5 py-0.5 rounded-full border border-blue-100 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 text-xs font-semibold">
                  {facts ? `${facts.docType} · ${document.categoryName}` : document.categoryName}
                </span>
                {facts && (
                  <span className="px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/40 bg-white dark:bg-transparent text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                    Hiệu lực {facts.validity.charAt(0).toLowerCase() + facts.validity.slice(1)}
                  </span>
                )}
                {currentVersion && (
                  <span className="px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                    Phiên bản {currentVersion.label}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                {facts && (
                  <>
                    <span>
                      Số hiệu{" "}
                      <strong className="font-mono font-medium text-slate-700 dark:text-slate-300">{facts.docNumber}</strong>
                    </span>
                    <span>
                      Ban hành:{" "}
                      <strong className="font-semibold text-slate-700 dark:text-slate-300">
                        {facts.issuer} · {facts.issuedAt}
                      </strong>
                    </span>
                  </>
                )}
                <span>
                  Tải lên:{" "}
                  <strong className="font-semibold text-slate-700 dark:text-slate-300">
                    {document.uploadedBy ?? "Không rõ"} · {document.uploadedAt}
                  </strong>
                </span>
                <span>{fileFacts}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions ?? (
              <>
                <button
                  type="button"
                  onClick={onView}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-blue-200/80 dark:border-blue-800/40 bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Xem tài liệu
                </button>
                {!readOnly && (
                  <button type="button" onClick={onEdit} className={SECONDARY_BUTTON}>
                    <Pencil className="w-4 h-4" />
                    Sửa metadata
                  </button>
                )}
                {canReprocess && (
                  <button
                    type="button"
                    onClick={onReprocess}
                    disabled={isReprocessing}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {livePipeline ? (
                      <ScanText className={`w-4 h-4 ${isReprocessing ? "animate-pulse" : ""}`} />
                    ) : (
                      <RotateCw className={`w-4 h-4 ${isReprocessing ? "animate-spin" : ""}`} />
                    )}
                    {isReprocessing ? "Đang gửi yêu cầu..." : extractLabel ?? "Chạy lại pipeline"}
                  </button>
                )}
              </>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Thao tác khác"
                className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-1.5 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1730] shadow-xl z-50 py-1.5 animate-in fade-in duration-100"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onDownload();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-500" />
                      Tải tệp về máy
                    </button>
                    {canDelete && (
                      <>
                        <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            onDelete();
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Xóa tài liệu
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <DocumentLifecycleStrip steps={pipeline?.lifecycle ?? lifecycleFromStatus(document)} />
        {pipeline?.banner && tone && (
          <div role="status" className={cn("flex items-start gap-3 px-4 py-3 rounded-xl border", tone.banner)}>
            <span aria-hidden="true" className={cn("mt-1.5 w-2.5 h-2.5 rounded-full ring-4 shrink-0", tone.ring)} />
            <div className="min-w-0 space-y-0.5">
              <p className={cn("text-sm font-bold", tone.bannerTitle)}>{pipeline.banner.title}</p>
              <p className="text-xs text-slate-700 dark:text-slate-300">{pipeline.banner.text}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
