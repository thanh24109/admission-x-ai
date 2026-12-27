"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, BookOpen, ChevronRight, FileText, RotateCcw } from "lucide-react";
import type { LibraryDetail } from "@/lib/library";
import { DocumentBreadcrumb } from "./DocumentBreadcrumb";
import { DocumentDetailHeader } from "./DocumentDetailHeader";
import { DocumentDetailTabs, type DetailTab, type DetailTabKey } from "./DocumentDetailTabs";
import { DocumentViewer } from "./viewer/DocumentViewer";
import { DocumentText, pageAnchor } from "./viewer/DocumentText";
import { DocumentActionCard } from "./detail/DocumentActionCard";
import { DocumentMetadataCard } from "./detail/DocumentMetadataCard";
import { RelatedDocumentsCard } from "./detail/RelatedDocumentsCard";
import { FileBadge, ValidityBadge } from "./LibraryBadges";
import {
  DocumentPreviewDialog,
  type DocumentPreviewTarget,
} from "@/components/documents/DocumentPreviewDialog";

interface DocumentDetailPageProps {
  document: LibraryDetail | undefined;
  error?: string;
  onRetry?: () => void;
}

export function DocumentDetailSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true">
      <div className="h-4 w-72 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="h-8 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 h-[600px] rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="lg:col-span-4 space-y-5">
          <div className="h-44 rounded-2xl bg-slate-100 dark:bg-slate-800" />
          <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
    </div>
  );
}

function Missing({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[500px] text-center p-8 bg-white dark:bg-[#0A1730] rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs">
      <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mb-4">
        {error ? <AlertCircle className="w-8 h-8" /> : <FileText className="w-8 h-8" />}
      </div>
      <h2 className="text-xl font-bold text-[#07164F] dark:text-white mb-2">
        {error ? "Không tải được tài liệu" : "Không tìm thấy tài liệu học vụ"}
      </h2>
      <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mb-6">
        {error ?? "Tài liệu không tồn tại, đã hết hiệu lực hoặc đang được Nhà trường cập nhật."}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {error && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#1E3250] text-sm font-semibold text-[#07164F] dark:text-white"
          >
            <RotateCcw className="w-4 h-4" />
            Thử lại
          </button>
        )}
        <Link
          href="/candidate/documents"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại Thư viện tài liệu</span>
        </Link>
      </div>
    </div>
  );
}

export function DocumentDetailPage({ document, error, onRetry }: DocumentDetailPageProps) {
  const [activeTab, setActiveTab] = useState<DetailTabKey>("viewer");
  const [viewerPage, setViewerPage] = useState(1);
  const [preview, setPreview] = useState<DocumentPreviewTarget | null>(null);

  const tabs = useMemo<DetailTab[]>(() => {
    if (!document) return [];
    const list: DetailTab[] = [{ key: "viewer", label: "Xem tài liệu" }];
    // Files the browser cannot show already display their text in the viewer tab.
    if (document.viewable && document.pages.length > 0) list.push({ key: "text", label: "Nội dung chữ" });
    list.push({ key: "toc", label: "Mục lục" });
    if (document.related.length > 0) list.push({ key: "related", label: "Tài liệu liên quan" });
    return list;
  }, [document]);

  if (!document) return <Missing error={error} onRetry={onRetry} />;

  const goToPage = (page: number | null) => {
    if (document.fileType === "pdf") {
      if (page) setViewerPage(page);
      setActiveTab("viewer");
      return;
    }
    // Other files: their text, scrolled to the page when it has one.
    setActiveTab(document.viewable ? "text" : "viewer");
    if (page) {
      window.setTimeout(() => {
        window.document.getElementById(pageAnchor(page))?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    }
  };

  const openOriginal = () =>
    setPreview({
      documentId: document.id,
      title: document.title,
      fileType: document.fileType,
      page: document.fileType === "pdf" ? viewerPage : undefined,
    });

  return (
    <div className="space-y-6">
      <DocumentBreadcrumb document={document} />
      <DocumentDetailHeader document={document} />
      <DocumentDetailTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-6">
          {activeTab === "viewer" && (
            <DocumentViewer document={document} targetPage={viewerPage} />
          )}

          {activeTab === "text" && <DocumentText document={document} />}

          {activeTab === "toc" && (
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E3ECF8] dark:border-[#1E3250]">
                <h3 className="text-base font-bold text-[#07164F] dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0866F5]" />
                  <span>Mục lục văn bản</span>
                </h3>
                {document.outline.length > 0 && (
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Bấm vào mục để chuyển đến trang</span>
                )}
              </div>
              {document.outline.length > 0 ? (
                <div className="space-y-1">
                  {document.outline.map((item, index) => (
                    <button
                      key={`${index}-${item.title}`}
                      type="button"
                      onClick={() => goToPage(item.page)}
                      style={{ paddingLeft: `${0.875 + (item.level - 1) * 1.25}rem` }}
                      className={`w-full flex items-center justify-between gap-3 py-2.5 pr-3.5 rounded-xl hover:bg-[#F5F8FD] dark:hover:bg-[#122A4E] text-left transition-colors group ${
                        item.level > 1
                          ? "text-xs sm:text-[13px] text-[#475569] dark:text-[#94A3B8]"
                          : "text-xs sm:text-sm font-semibold text-[#07164F] dark:text-white"
                      }`}
                    >
                      <span className="group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] transition-colors line-clamp-2">
                        {item.title}
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {item.page && (
                          <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                            Trang {item.page}
                          </span>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] group-hover:text-[#0866F5] transition-colors" />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-[#94A3B8]">
                  Văn bản ngắn (biểu mẫu, thông báo một trang) nên không có mục lục.
                </div>
              )}
            </div>
          )}

          {activeTab === "related" && (
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs">
              <h3 className="text-base font-bold text-[#07164F] dark:text-white mb-4">
                Cùng danh mục “{document.categoryName}”
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {document.related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/candidate/documents/${item.id}`}
                    className="p-4 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] hover:border-[#0866F5]/50 hover:shadow-xs transition-all flex flex-col justify-between group bg-[#F8FAFC]/50 dark:bg-[#071328]/50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <FileBadge fileType={item.fileType} label={item.fileLabel} size="sm" />
                        {item.validity !== "in_force" ? (
                          <ValidityBadge validity={item.validity} />
                        ) : (
                          item.pageCount && (
                            <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                              {item.pageCount} trang
                            </span>
                          )
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] line-clamp-2 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2 mt-1.5 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                    <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-[#1E3250] flex items-center justify-between text-xs text-[#0866F5] dark:text-[#3B82F6] font-medium">
                      <span>Xem tài liệu</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <DocumentActionCard document={document} onOpenOriginal={openOriginal} />
          <DocumentMetadataCard document={document} />
          <RelatedDocumentsCard document={document} />
        </div>
      </div>

      <DocumentPreviewDialog target={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
