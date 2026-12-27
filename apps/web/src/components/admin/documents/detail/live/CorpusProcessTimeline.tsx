"use client";

import React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  FileDown,
  Globe,
  Scissors,
  ScanText,
  SpellCheck,
  Upload,
} from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { DocumentDetailTab } from "@/types/documentPipeline";
import { formatFileSize } from "@/data/knowledgeDocumentsMock";
import {
  CORPUS_EXTRACTION_LABELS,
  PAGE_METHOD_LABELS,
  PageMethod,
  PipelineVersion,
  STRUCTURE_KIND_TEXT,
} from "@/lib/ingestion";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import { PipelineUnavailable } from "../PipelineUnavailable";
import { BADGE, TONE } from "./liveMeta";

interface CorpusProcessTimelineProps {
  document: KnowledgeDocument;
  /** Current version with its provenance; undefined while loading. */
  version: PipelineVersion | null | undefined;
  onNavigateTab: (tab: DocumentDetailTab) => void;
}

interface Step {
  key: string;
  icon: React.ElementType;
  title: string;
  when?: string | null;
  lines: React.ReactNode[];
  action?: React.ReactNode;
}

function safeLink(url: string | null | undefined): string | null {
  return url && /^https:\/\//i.test(url) ? url : null;
}

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-[#0866F5] dark:text-blue-400 hover:underline"
    >
      {children}
      <ExternalLink className="w-3 h-3" aria-hidden />
    </a>
  );
}

/**
 * How an imported EPU document was processed: the crawldataepu steps (crawl, text, OCR fixes,
 * cutting) and its import and index here. There are no worker jobs for these documents.
 */
export function CorpusProcessTimeline({ document, version, onNavigateTab }: CorpusProcessTimelineProps) {
  if (version === undefined) {
    return <p className={`${DETAIL_MUTED} py-10 text-center`}>Đang tải quá trình xử lý...</p>;
  }
  const provenance = version?.provenance;
  if (!version || !provenance) {
    return (
      <PipelineUnavailable
        title="Chưa có dữ liệu quá trình xử lý"
        description="Phiên bản này chưa có thông tin xử lý từ kho văn bản. Chạy npm run import:epu-corpus -- --apply để bổ sung."
      />
    );
  }

  const meta = document.meta;
  const pages = provenance.pages;
  const methods = (Object.entries(pages.byMethod) as [PageMethod, number][])
    .filter(([method]) => method !== "none")
    .sort((a, b) => b[1] - a[1]);
  const dropped = pages.total - pages.kept;
  const structure = provenance.structureKind ? STRUCTURE_KIND_TEXT[provenance.structureKind] : undefined;
  const superseded = meta?.validity === "superseded";
  const sourceUrl = safeLink(provenance.sourceUrl ?? meta?.sourceUrl);
  const fileUrl = safeLink(provenance.originalFileUrl);
  const chunkCount = meta?.chunkCount || provenance.chunkCount;

  const steps: Step[] = [
    {
      key: "posted",
      icon: Globe,
      title: "Đăng trên cổng thông tin sinh viên",
      when: provenance.postedOn ?? meta?.postedOn,
      lines: [
        sourceUrl ? <OutLink href={sourceUrl}>Bài đăng gốc trên sv.epu.edu.vn</OutLink> : "Không rõ bài đăng gốc.",
      ],
    },
    {
      key: "download",
      icon: FileDown,
      title: "Tải tệp gốc",
      lines: [
        [document.filename, document.fileType?.toUpperCase(), formatFileSize(document.fileSizeBytes)]
          .filter(Boolean)
          .join(" · "),
        fileUrl ? <OutLink href={fileUrl}>Tệp trên media.epu.edu.vn</OutLink> : null,
      ].filter(Boolean),
    },
    {
      key: "extract",
      icon: ScanText,
      title: "Trích chữ",
      lines: [
        CORPUS_EXTRACTION_LABELS[provenance.extraction],
        <span key="methods" className="flex flex-wrap gap-1.5">
          {methods.map(([method, count]) => (
            <span key={method} className={cn(BADGE, TONE.info)}>
              {PAGE_METHOD_LABELS[method]} · {count} {pages.total > 1 ? "trang" : "lần"}
            </span>
          ))}
        </span>,
        provenance.ocrConf !== null ? `Độ tin cậy OCR trung bình ${provenance.ocrConf}%` : null,
      ].filter(Boolean),
      action: (
        <button type="button" onClick={() => onNavigateTab("extracted")} className={DETAIL_SECONDARY_BUTTON}>
          Xem từng trang
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      ),
    },
    {
      key: "fix",
      icon: SpellCheck,
      title: "Sửa lỗi chữ",
      lines:
        pages.wordsCorrected > 0 || pages.linesDropped > 0
          ? [
              pages.wordsCorrected > 0
                ? `Sửa ${pages.wordsCorrected.toLocaleString("vi-VN")} từ OCR đọc sai ở ${pages.corrected} trang (đối chiếu từ điển và ảnh trang).`
                : null,
              pages.linesDropped > 0
                ? `Bỏ ${pages.linesDropped.toLocaleString("vi-VN")} dòng rác (dấu mộc, chữ ký, ký tự nhiễu).`
                : null,
            ].filter(Boolean)
          : [provenance.extraction === "ocr" ? "Không có từ nào phải sửa." : "Không cần sửa: chữ lấy trực tiếp hoặc chép tay."],
    },
    {
      key: "cut",
      icon: Scissors,
      title: "Làm sạch và cắt đoạn",
      lines: [
        structure ? (
          <span key="kind">
            <strong className="font-semibold text-[#07164F] dark:text-white">{structure.label}:</strong> {structure.rule}
          </span>
        ) : (
          "Cắt theo trang (không nhận ra cấu trúc)."
        ),
        `${provenance.chunkCount} đoạn${dropped > 0 ? ` · ${dropped} trang bị bỏ (trống, bìa, mục lục hoặc không dùng được)` : ""}`,
      ],
    },
    {
      key: "import",
      icon: Upload,
      title: "Nhập vào hệ thống",
      when: version.createdAt,
      lines: [
        `Phiên bản v${version.versionNo} · ${version.createdBy ?? "Không rõ"}`,
        "Duyệt trích xuất và sàng lọc được ghi tự động khi nhập: nội dung đã được làm sạch và chia đoạn sẵn.",
      ],
      action: (
        <button type="button" onClick={() => onNavigateTab("review")} className={DETAIL_SECONDARY_BUTTON}>
          Xem các đoạn
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      ),
    },
    {
      key: "index",
      icon: Database,
      title: superseded ? "Index (không tìm kiếm)" : "Index",
      lines: superseded
        ? [
            `${chunkCount} đoạn trong chỉ mục từ khóa, không có vector.`,
            "Văn bản hết hiệu lực: chat không bao giờ dùng để trả lời.",
          ]
        : [
            `${chunkCount} đoạn · vector BGE-M3 1024 chiều (tính sẵn bởi crawldataepu) · chỉ mục từ khóa BM25`,
            "Chat tìm bằng kết hợp từ khóa và vector (RRF).",
          ],
      action: (
        <button type="button" onClick={() => onNavigateTab("chunks")} className={DETAIL_SECONDARY_BUTTON}>
          Xem chunk
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-5`}>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={DETAIL_CARD_TITLE}>Quá trình xử lý</h2>
          <span className={cn(BADGE, TONE.neutral)}>Kho văn bản EPU</span>
        </div>
        <p className={DETAIL_MUTED}>
          Văn bản được thu thập và xử lý bằng crawldataepu rồi nhập vào hệ thống, nên không có job của worker. Các bước
          dưới đây lấy từ dữ liệu xử lý của kho.
        </p>
      </div>

      <ol className="relative space-y-0">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const last = index === steps.length - 1;
          return (
            <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0">
              {!last && (
                <span aria-hidden className="absolute left-[17px] top-9 bottom-0 w-px bg-emerald-200 dark:bg-emerald-900/60" />
              )}
              <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-400">
                <Icon className="w-4 h-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 space-y-1.5 pt-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="text-sm font-bold text-[#07164F] dark:text-white">{step.title}</h3>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-label="Đã xong" />
                  {step.when && <span className="text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">{step.when}</span>}
                </div>
                <div className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {step.lines.map((line, n) => (
                    <div key={n}>{line}</div>
                  ))}
                </div>
                {step.action && <div className="pt-1">{step.action}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
