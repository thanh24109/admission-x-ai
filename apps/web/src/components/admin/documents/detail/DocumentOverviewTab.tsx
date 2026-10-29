"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  FilePlus2,
  Link2,
  RefreshCcw,
  RotateCw,
  Pencil,
} from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { DocumentDetailTab, DocumentPipelineDetails } from "@/types/documentPipeline";
import { formatFileSize } from "@/data/knowledgeDocumentsMock";
import { KNOWLEDGE_STATUS_META } from "@/components/admin/knowledge/KnowledgeStatusBadge";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "./detailStyles";
import { PipelineUnavailable } from "./PipelineUnavailable";

interface DocumentOverviewTabProps {
  document: KnowledgeDocument;
  pipeline: DocumentPipelineDetails | null;
  onNavigateTab: (tab: DocumentDetailTab) => void;
  onEdit: () => void;
  onReprocess: () => void;
  isReprocessing?: boolean;
}

function StatCard({ label, value, total, unit, note }: { label: string; value: number; total?: number; unit?: string; note: string }) {
  return (
    <div className={`${DETAIL_CARD} p-5 space-y-1.5`}>
      <p className={`${DETAIL_MUTED} font-medium`}>{label}</p>
      <p className="text-[28px] leading-none font-bold tracking-tight text-[#07164F] dark:text-white">
        {value.toLocaleString("vi-VN")}
        {total !== undefined && <span className="text-sm font-medium text-slate-400"> / {total.toLocaleString("vi-VN")}</span>}
        {unit && <span className="text-sm font-medium text-slate-400"> {unit}</span>}
      </p>
      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate" title={note}>
        {note}
      </p>
    </div>
  );
}

function MetadataList({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
      {items.map(([term, value]) => (
        <div key={term} className="space-y-0.5 min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] dark:text-[#64748B]">{term}</dt>
          <dd className="text-sm text-[#07164F] dark:text-slate-100 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DocumentOverviewTab({
  document,
  pipeline,
  onNavigateTab,
  onEdit,
  onReprocess,
  isReprocessing = false,
}: DocumentOverviewTabProps) {
  const keywords = document.keywords?.length ? document.keywords.join(", ") : "Chưa có";
  const metadata: [string, string][] = pipeline
    ? [
        ["Số hiệu", pipeline.facts.docNumber],
        ["Loại văn bản", pipeline.facts.docType],
        ["Đơn vị ban hành", pipeline.facts.issuer],
        ["Ngày ban hành", pipeline.facts.issuedAt],
        ["Hiệu lực", pipeline.facts.validity],
        ["Danh mục", document.categoryName],
        ["Đối tượng", pipeline.facts.audience],
        ["Phạm vi truy cập", pipeline.facts.visibility],
        ["Ngôn ngữ", pipeline.facts.language],
        ["Từ khóa", keywords],
      ]
    : [
        ["Danh mục", document.categoryName],
        ["Trạng thái xử lý", KNOWLEDGE_STATUS_META[document.status].label],
        ["Tên tệp", document.filename || "Chưa có tệp"],
        ["Định dạng · dung lượng", `${document.fileType?.toUpperCase() ?? "—"} · ${formatFileSize(document.fileSizeBytes)}`],
        ["Người tải lên", document.uploadedBy ?? "Không rõ"],
        ["Ngày tải lên", document.uploadedAt],
        ["Từ khóa", keywords],
      ];
  const canReprocess = document.status === "indexed" || document.status === "failed";
  const insights = pipeline?.insights;

  return (
    <div className="space-y-6">
      {insights ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Trang trích xuất"
            value={insights.pages.extracted}
            total={insights.pages.total}
            note={`${insights.pages.ocr} trang dùng OCR`}
          />
          <StatCard
            label="Chunk"
            value={insights.chunks.count}
            note={`Trung bình ${insights.chunks.averageTokens} token · ${insights.chunks.strategy}`}
          />
          <StatCard
            label="Vector đã index"
            value={insights.vectors.indexed}
            total={insights.vectors.total}
            note={insights.vectors.collection}
          />
          <StatCard
            label="Được trích dẫn (30 ngày)"
            value={insights.citations30d.count}
            unit="lượt"
            note={`Chunk dùng nhiều nhất: ${insights.citations30d.topChunk}`}
          />
        </div>
      ) : (
        <PipelineUnavailable
          title="Chưa có số liệu pipeline"
          description={
            pipeline
              ? "Số trang, chunk, vector và lượt trích dẫn có sau khi lần chạy hiện tại hoàn tất."
              : "Số trang trích xuất, chunk, vector và lượt trích dẫn sẽ hiển thị khi pipeline được kết nối với kho tài liệu."
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className={DETAIL_CARD_TITLE}>Metadata tài liệu</h2>
              {insights && (
                <span className={DETAIL_MUTED}>Gắn vào payload của {insights.vectors.indexed} vector</span>
              )}
              <button type="button" onClick={onEdit} className={`${DETAIL_SECONDARY_BUTTON} ml-auto`}>
                <Pencil className="w-3.5 h-3.5" />
                Chỉnh sửa
              </button>
            </div>
            <MetadataList items={metadata} />
            {pipeline && (
              <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Sửa metadata chỉ cập nhật payload vector — không phải chạy lại embedding.
              </p>
            )}
          </section>

          <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-3`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className={DETAIL_CARD_TITLE}>{pipeline ? "Tóm tắt nội dung" : "Mô tả"}</h2>
              {pipeline && <span className={DETAIL_MUTED}>Tạo tự động từ nội dung trích xuất · đã được duyệt</span>}
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {pipeline?.summary ||
                document.description ||
                "Chưa có mô tả. Có thể bổ sung bằng nút Chỉnh sửa ở phần Metadata."}
            </p>
          </section>

          {pipeline && pipeline.warnings.length > 0 && (
            <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-3`}>
              <h2 className={DETAIL_CARD_TITLE}>Cảnh báo chất lượng</h2>
              <ul className="space-y-2.5">
                {pipeline.warnings.map((warning) => (
                  <li
                    key={warning.title}
                    className="flex items-start gap-3 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20"
                  >
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#07164F] dark:text-white">{warning.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{warning.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(warning.action.tab)}
                      className="inline-flex items-center gap-1 shrink-0 text-xs font-semibold text-[#0866F5] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {warning.action.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section className={`${DETAIL_CARD} p-5 space-y-2`}>
            <h2 className={`${DETAIL_CARD_TITLE} mb-1`}>Thao tác pipeline</h2>
            <PipelineAction
              icon={RotateCw}
              title={isReprocessing ? "Đang gửi yêu cầu..." : "Chạy lại toàn bộ pipeline"}
              note="Khi đổi parser hoặc chiến lược chunk"
              onClick={onReprocess}
              disabled={!canReprocess || isReprocessing}
            />
            <PipelineAction icon={RefreshCcw} title="Embedding lại" note="Giữ nguyên chunk, tạo lại vector" disabled />
            <PipelineAction icon={FilePlus2} title="Tải lên phiên bản mới" note="Thay file, giữ lịch sử và liên kết" disabled />
            <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
            <PipelineAction icon={Ban} title="Ngừng sử dụng" note="Gỡ vector khỏi index, giữ file gốc" tone="danger" disabled />
            <p className="pt-1 text-[11px] text-[#94A3B8] dark:text-[#64748B]">
              Các thao tác mờ sẽ dùng được khi API pipeline hỗ trợ.
            </p>
          </section>

          {pipeline && (
            <>
              <section className={`${DETAIL_CARD} p-5 space-y-3`}>
                <h2 className={DETAIL_CARD_TITLE}>Văn bản liên quan</h2>
                {pipeline.related.map((item) => (
                  <div key={item.title} className="p-3 rounded-xl bg-slate-50 dark:bg-[#071328]/60 space-y-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      {item.relation === "replaces" ? "Thay thế cho" : "Biểu mẫu đính kèm"}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0866F5] dark:text-blue-400">
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{item.note}</p>
                  </div>
                ))}
              </section>

              <section className={`${DETAIL_CARD} p-5 space-y-3`}>
                <h2 className={DETAIL_CARD_TITLE}>Lịch sử phiên bản</h2>
                <ol className="space-y-3">
                  {pipeline.versions.map((version) => (
                    <li key={version.label} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-1.5 w-2.5 h-2.5 rounded-full shrink-0",
                          version.isCurrent ? "bg-[#0866F5] ring-4 ring-blue-100 dark:ring-blue-950" : "bg-slate-300 dark:bg-slate-600"
                        )}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#07164F] dark:text-white">
                          {version.label}
                          {version.isCurrent && " · hiện tại"}{" "}
                          <span className="text-xs font-normal text-[#64748B] dark:text-[#94A3B8]">{version.date}</span>
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{version.note}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PipelineAction({
  icon: Icon,
  title,
  note,
  onClick,
  disabled = false,
  tone = "default",
}: {
  icon: React.ElementType;
  title: string;
  note: string;
  onClick?: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        tone === "danger"
          ? "border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          : "border-[#E3ECF8] dark:border-[#1E3250] hover:bg-slate-50 dark:hover:bg-slate-800/40"
      )}
    >
      <Icon className={cn("w-4 h-4 mt-0.5 shrink-0", tone === "danger" ? "text-rose-500" : "text-[#0866F5] dark:text-blue-400")} />
      <span className="min-w-0">
        <span className={cn("block text-sm font-semibold", tone === "danger" ? "text-rose-600 dark:text-rose-400" : "text-[#07164F] dark:text-white")}>
          {title}
        </span>
        <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">{note}</span>
      </span>
    </button>
  );
}
