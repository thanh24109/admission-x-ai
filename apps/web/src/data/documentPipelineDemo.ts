/**
 * SAMPLE DATA (dữ liệu minh họa): a pipeline for every mock document, so each row of the demo
 * list opens a filled detail page. The documents drawn in the design (kdoc-14…17, 22) keep their own
 * samples; the others reuse the sample of their status with their own facts and summary.
 * Replace with the pipeline API when it exists.
 */
import { DocumentFacts, DocumentPipelineDetails, LifecycleStep } from "@/types/documentPipeline";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { lifecycleFromStatus } from "@/lib/documentLifecycle";
import { getDocumentTitle } from "./knowledgeDocumentsMock";
import { SAMPLE_INDEXED_PIPELINE } from "./documentPipelineMock";
import {
  SAMPLE_FAILED_PIPELINE,
  SAMPLE_OCR_DISABLED_PIPELINE,
  SAMPLE_REVIEW_PIPELINE,
  SAMPLE_RUNNING_PIPELINE,
} from "./documentPipelineScenarios";

/** Mock documents with a pipeline drawn in the design artboards. */
const DESIGN_PIPELINES: Record<string, DocumentPipelineDetails> = {
  "kdoc-14": SAMPLE_INDEXED_PIPELINE,
  "kdoc-15": SAMPLE_RUNNING_PIPELINE,
  "kdoc-16": SAMPLE_REVIEW_PIPELINE,
  "kdoc-17": SAMPLE_FAILED_PIPELINE,
  "kdoc-22": SAMPLE_OCR_DISABLED_PIPELINE,
};

const ISSUERS: Record<string, string> = {
  "cat-01": "Phòng Đào tạo",
  "cat-02": "Phòng Công tác sinh viên",
  "cat-03": "Phòng Khảo thí & ĐBCL",
  "cat-04": "Phòng Hành chính – Tổng hợp",
  "cat-05": "Phòng Đào tạo",
  "cat-06": "Phòng Công tác sinh viên",
  "cat-08": "Ban Giám hiệu",
};

const DOC_TYPES = ["Quy chế", "Quy định", "Thông báo", "Hướng dẫn", "Quyết định"];

function docType(doc: KnowledgeDocument): string {
  if (doc.sample) return doc.sample.docType;
  const title = getDocumentTitle(doc).toLowerCase();
  const found = DOC_TYPES.find((type) => title.startsWith(type.toLowerCase()));
  if (found) return found;
  if (title.includes("mẫu") || title.startsWith("đơn") || doc.fileType === "xlsx") return "Biểu mẫu";
  return "Tài liệu";
}

/** Rough page count for documents without extracted pages (~150 KB a page, at least 1). */
function estimatePages(doc: KnowledgeDocument): number {
  if (doc.sample?.pageCount) return doc.sample.pageCount;
  return Math.max(1, Math.round(doc.fileSizeBytes / (150 * 1024)));
}

function facts(doc: KnowledgeDocument, base: DocumentFacts, pageCount = estimatePages(doc)): DocumentFacts {
  const issuedAt = doc.uploadedAt.split(" ")[0];
  return {
    ...base,
    pageCount,
    docNumber: doc.sample?.docNumber ?? "Chưa nhập số hiệu",
    docType: docType(doc),
    issuer: ISSUERS[doc.categoryId] ?? base.issuer,
    issuedAt,
    validity: doc.sample
      ? `${doc.sample.validity.label} · ${doc.sample.validity.note.toLowerCase()}`
      : `Từ ${issuedAt} · không thời hạn`,
  };
}

/** Waiting for approval or a worker, or a form kept as an attachment: no run, nothing extracted. */
function pendingPipeline(doc: KnowledgeDocument): DocumentPipelineDetails {
  const uploaded: LifecycleStep = { label: "Đã tải lên", detail: doc.uploadedAt, state: "done" };
  const lifecycle: LifecycleStep[] =
    doc.sample?.stage === "review"
      ? [
          uploaded,
          { label: "Chờ duyệt", detail: doc.sample.statusNote, state: "current", tone: "warning" },
          { label: "Đang xử lý", state: "upcoming" },
          { label: "Đã index", state: "upcoming" },
        ]
      : doc.sample?.stage === "attachment"
      ? [
          uploaded,
          { label: "Nhận diện là biểu mẫu", state: "done" },
          { label: "Tệp đính kèm", detail: "không embedding", state: "current", tone: "success" },
        ]
      : lifecycleFromStatus(doc);
  return {
    isSample: true,
    facts: facts(doc, SAMPLE_RUNNING_PIPELINE.facts),
    lifecycle,
    summary: doc.sample?.stage === "attachment" ? doc.description : "",
    warnings: [],
    related: [],
    versions: [],
    runs: [],
    outline: [],
    pages: [],
    chunks: [],
    retrievalSample: { question: "", results: [] },
    config: { ...SAMPLE_RUNNING_PIPELINE.config, inheritedFrom: doc.categoryName },
  };
}

export function getSamplePipeline(doc: KnowledgeDocument): DocumentPipelineDetails {
  const design = DESIGN_PIPELINES[doc.id];
  if (design) return design;
  if (doc.sample?.stage === "review" || doc.sample?.stage === "attachment") return pendingPipeline(doc);
  const retired = doc.sample?.stage === "retired";
  switch (doc.status) {
    case "pending":
      return pendingPipeline(doc);
    case "processing":
      return { ...SAMPLE_RUNNING_PIPELINE, facts: facts(doc, SAMPLE_RUNNING_PIPELINE.facts) };
    case "failed":
      return { ...SAMPLE_FAILED_PIPELINE, facts: facts(doc, SAMPLE_FAILED_PIPELINE.facts) };
    case "indexed":
      return {
        ...SAMPLE_INDEXED_PIPELINE,
        // The extracted pages and chunks are those of the sample, so its page count stays.
        facts: facts(doc, SAMPLE_INDEXED_PIPELINE.facts, SAMPLE_INDEXED_PIPELINE.facts.pageCount),
        lifecycle: SAMPLE_INDEXED_PIPELINE.lifecycle.map((step, index): LifecycleStep => {
          if (index === 0) return { ...step, detail: doc.uploadedAt };
          if (index === 1) return { ...step, detail: ISSUERS[doc.categoryId] };
          // Retired: vectors removed, the file is kept.
          if (retired && step.label === "Đã index") return { ...step, state: "done" };
          if (retired && step.label === "Ngừng sử dụng") return { ...step, detail: doc.sample?.updatedAt, state: "current" };
          return step;
        }),
        insights:
          retired && SAMPLE_INDEXED_PIPELINE.insights
            ? {
                ...SAMPLE_INDEXED_PIPELINE.insights,
                vectors: { ...SAMPLE_INDEXED_PIPELINE.insights.vectors, indexed: 0 },
                citations30d: { count: 0, topChunk: "—" },
              }
            : SAMPLE_INDEXED_PIPELINE.insights,
        summary:
          doc.description ||
          `Tóm tắt "${getDocumentTitle(doc)}" (mẫu): nội dung chính được tạo tự động từ văn bản đã trích xuất.`,
        related: [],
        config: { ...SAMPLE_INDEXED_PIPELINE.config, inheritedFrom: doc.categoryName },
      };
  }
}
