"use client";

import React from "react";
import { AlertTriangle, ArrowRight, Loader2, ScanText } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { DocumentDetailTab } from "@/types/documentPipeline";
import { formatFileSize } from "@/data/knowledgeDocumentsMock";
import { PIPELINE_STAGE_META } from "@/components/admin/knowledge/KnowledgeStatusBadge";
import { EXTRACTION_MODE_TEXT, PAGE_METHOD_LABELS, PageMethod, formatPageRanges, pipelineStage } from "@/lib/ingestion";
import { isImported } from "@/lib/knowledgeDocuments";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import type { DocumentPipelineData } from "./useDocumentPipeline";
import { BADGE, TONE } from "./liveMeta";

interface LiveOverviewTabProps {
  document: KnowledgeDocument;
  data: DocumentPipelineData | null;
  onNavigateTab: (tab: DocumentDetailTab) => void;
  onEdit: () => void;
  /** Absent when the user cannot start an extraction (not ADMIN, or unsupported type). */
  onExtract?: () => void;
  extractLabel: string;
  isExtracting: boolean;
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={`${DETAIL_CARD} p-5 space-y-1.5`}>
      <p className={DETAIL_MUTED}>{label}</p>
      <p className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white">{value}</p>
      {note && <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{note}</p>}
    </div>
  );
}

/** Next step for the ADMIN, by pipeline stage. */
const NEXT_STEP: Partial<Record<ReturnType<typeof pipelineStage>, string>> = {
  uploaded: "Bấm Trích xuất để worker đọc tài liệu và tạo Markdown nháp.",
  extracting: "Worker đang đọc từng trang; trang này tự cập nhật.",
  needs_vlm: "Các trang scan/ảnh đang chờ Gemini đọc. Trang có chữ đã có Markdown nháp.",
  extraction_failed: "Xem nhật ký ở tab Xử lý & nhật ký, rồi trích xuất lại.",
  needs_extraction_review: "Bản nháp đã sẵn sàng: đối chiếu với file gốc, sửa chữ, xem các đoạn và đưa vào kho ở tab Duyệt & đưa vào kho.",
  needs_curation_review: "Bản nháp đã sẵn sàng: đối chiếu với file gốc, sửa chữ, xem các đoạn và đưa vào kho ở tab Duyệt & đưa vào kho.",
  indexing: "Đang chia chunk và tạo embedding; trang này tự cập nhật.",
  indexed: "Tài liệu đã được index và dùng được trong Chat AI học vụ.",
  index_failed: "Xem lý do ở tab Xử lý & nhật ký.",
};

export function LiveOverviewTab({
  document,
  data,
  onNavigateTab,
  onEdit,
  onExtract,
  extractLabel,
  isExtracting,
}: LiveOverviewTabProps) {
  const pipeline = document.pipeline;
  const stage = pipeline ? pipelineStage(pipeline) : "uploaded";
  const pages = data?.extraction?.pages ?? [];
  const extracted = pages.filter((page) => page.status === "extracted").length;
  const waiting = pages.filter((page) => page.status === "needs_vlm").length;
  const current = data?.extraction?.version;
  const warnings = current?.warnings.filter((warning) => warning.code !== "needs_vlm") ?? [];
  // Imported EPU documents: read only, processed by crawldataepu (no worker job).
  const imported = isImported(document);
  const provenance = current?.provenance ?? null;
  const methodNote = provenance
    ? (Object.entries(provenance.pages.byMethod) as [PageMethod, number][])
        .filter(([method]) => method !== "none")
        .sort((a, b) => b[1] - a[1])
        .map(([method, count]) => `${PAGE_METHOD_LABELS[method]} ${count}`)
        .join(" · ")
    : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat
          label="Trạng thái pipeline"
          value={PIPELINE_STAGE_META[stage].label}
          note={PIPELINE_STAGE_META[stage].note}
        />
        <Stat
          label="Số trang"
          value={pipeline?.pageCount ? String(pipeline.pageCount) : "—"}
          note={`${document.fileType?.toUpperCase() ?? ""} · ${formatFileSize(document.fileSizeBytes)}`}
        />
        <Stat
          label="Trang đã trích xuất"
          value={pages.length ? `${extracted}/${pages.length}` : "—"}
          note={
            methodNote ||
            (waiting ? `${waiting} trang chờ Gemini` : pages.length ? "Không còn trang chờ Gemini" : "Chưa trích xuất")
          }
        />
        <Stat
          label="Phiên bản hiện tại"
          value={current ? `v${current.versionNo}` : "—"}
          note={current ? `${current.createdBy ?? "Không rõ"} · ${current.createdAt}` : "Chưa có phiên bản"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-3`}>
            <h2 className={DETAIL_CARD_TITLE}>Cảnh báo cần kiểm tra</h2>
            {warnings.length === 0 ? (
              <p className={DETAIL_MUTED}>
                {current ? "Bản trích xuất hiện tại không có cảnh báo." : "Chưa có bản trích xuất."}
              </p>
            ) : (
              <ul className="space-y-2">
                {warnings.map((warning) => (
                  <li
                    key={warning.code}
                    className="flex items-start gap-3 p-3 rounded-xl border border-amber-200/80 dark:border-amber-800/40 bg-amber-50/60 dark:bg-amber-950/20"
                  >
                    <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#07164F] dark:text-white">{warning.label}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        Trang {warning.pages.join(", ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab("extracted")}
                      className="text-[11px] font-semibold text-[#0866F5] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Xem trang
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-3`}>
            <h2 className={DETAIL_CARD_TITLE}>Mô tả</h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {document.description || <span className={DETAIL_MUTED}>Chưa có mô tả.</span>}
            </p>
            {document.keywords && document.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {document.keywords.map((keyword) => (
                  <span key={keyword} className={cn(BADGE, TONE.neutral)}>
                    {keyword}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className={`${DETAIL_CARD} p-5 space-y-3`}>
            <h2 className={DETAIL_CARD_TITLE}>Bước tiếp theo</h2>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {imported
                ? "Văn bản nhập từ kho văn bản EPU: chỉ xem, thay đổi bằng cách nhập lại kho. Xem các bước từ trích chữ tới index ở tab Xử lý & nhật ký."
                : NEXT_STEP[stage] ?? PIPELINE_STAGE_META[stage].note}
            </p>
            <div className="flex flex-wrap gap-2">
              {onExtract && (
                <button
                  type="button"
                  onClick={onExtract}
                  disabled={isExtracting}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
                  {extractLabel}
                </button>
              )}
              {(stage === "needs_extraction_review" || stage === "needs_curation_review") && (
                <button
                  type="button"
                  onClick={() => onNavigateTab("review")}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Đi tới Duyệt &amp; đưa vào kho
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button type="button" onClick={() => onNavigateTab("processing")} className={DETAIL_SECONDARY_BUTTON}>
                Xử lý &amp; nhật ký
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              {!imported && (
                <button type="button" onClick={onEdit} className={DETAIL_SECONDARY_BUTTON}>
                  Sửa metadata
                </button>
              )}
            </div>
          </section>

          <section className={`${DETAIL_CARD} p-5 space-y-3`}>
            <h2 className={DETAIL_CARD_TITLE}>Lịch sử phiên bản</h2>
            {!data || data.versions.length === 0 ? (
              <p className={DETAIL_MUTED}>Chưa có phiên bản trích xuất nào.</p>
            ) : (
              <ol className="space-y-2.5">
                {data.versions.map((version) => {
                  const versionStage = pipelineStage({
                    extractionStatus: version.extractionStatus,
                    reviewStatus: version.reviewStatus,
                    indexStatus: version.indexStatus,
                    pageCount: version.pageCount,
                    currentVersionId: version.id,
                  });
                  const isCurrent = version.id === pipeline?.currentVersionId;
                  return (
                    <li key={version.id} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#07164F] dark:text-white">
                          v{version.versionNo}
                          {isCurrent && <span className="ml-1.5 font-medium text-[#0866F5]">· hiện tại</span>}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {version.createdBy ?? "Không rõ"} · {version.createdAt}
                          {version.pageCount ? ` · ${version.pageCount} trang` : ""}
                        </p>
                        {version.provenance && (
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Nhập từ kho văn bản EPU</p>
                        )}
                        {version.mode && (
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            Kiểu: {EXTRACTION_MODE_TEXT[version.mode].label}
                            {version.mode === "by_page" && version.vlmPages.length > 0
                              ? ` (Gemini: trang ${formatPageRanges(version.vlmPages)})`
                              : ""}
                          </p>
                        )}
                      </div>
                      <span className={cn(BADGE, PIPELINE_STAGE_META[versionStage].badge)}>
                        {PIPELINE_STAGE_META[versionStage].label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
