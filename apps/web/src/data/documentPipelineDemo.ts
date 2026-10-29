/**
 * SAMPLE DATA (dữ liệu minh họa): a pipeline for every mock document, so each row of the demo
 * list opens a filled detail page. The four documents of the design (kdoc-14…17) keep their own
 * samples; the others reuse the sample of their status with their own facts and summary.
 * Replace with the pipeline API when it exists.
 */
import { DocumentFacts, DocumentPipelineDetails } from "@/types/documentPipeline";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { lifecycleFromStatus } from "@/lib/documentLifecycle";
import { getDocumentTitle } from "./knowledgeDocumentsMock";
import { SAMPLE_INDEXED_PIPELINE } from "./documentPipelineMock";
import {
  SAMPLE_FAILED_PIPELINE,
  SAMPLE_REVIEW_PIPELINE,
  SAMPLE_RUNNING_PIPELINE,
} from "./documentPipelineScenarios";

/** Mock documents with a pipeline drawn in the design artboards. */
const DESIGN_PIPELINES: Record<string, DocumentPipelineDetails> = {
  "kdoc-14": SAMPLE_INDEXED_PIPELINE,
  "kdoc-15": SAMPLE_RUNNING_PIPELINE,
  "kdoc-16": SAMPLE_REVIEW_PIPELINE,
  "kdoc-17": SAMPLE_FAILED_PIPELINE,
};

/** Numbers shown in the list artboard; other mock documents have none. */
const DOC_NUMBERS: Record<string, string> = {
  "kdoc-18": "3863/TB-ĐHĐL",
  "kdoc-20": "3862/TB-ĐHĐL",
  "kdoc-21": "3855/TB-ĐHĐL",
  "kdoc-22": "1835/QĐ-ĐHĐL",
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
  const title = getDocumentTitle(doc).toLowerCase();
  const found = DOC_TYPES.find((type) => title.startsWith(type.toLowerCase()));
  if (found) return found;
  if (title.includes("mẫu") || title.startsWith("đơn") || doc.fileType === "xlsx") return "Biểu mẫu";
  return "Tài liệu";
}

/** Rough page count for documents without extracted pages (~150 KB a page, at least 1). */
function estimatePages(doc: KnowledgeDocument): number {
  return Math.max(1, Math.round(doc.fileSizeBytes / (150 * 1024)));
}

function facts(doc: KnowledgeDocument, base: DocumentFacts, pageCount = estimatePages(doc)): DocumentFacts {
  const issuedAt = doc.uploadedAt.split(" ")[0];
  return {
    ...base,
    pageCount,
    docNumber: DOC_NUMBERS[doc.id] ?? "Chưa nhập số hiệu",
    docType: docType(doc),
    issuer: ISSUERS[doc.categoryId] ?? base.issuer,
    issuedAt,
    validity: `Từ ${issuedAt} · không thời hạn`,
  };
}

/** Waiting for approval or a worker: no run yet, nothing extracted. */
function pendingPipeline(doc: KnowledgeDocument): DocumentPipelineDetails {
  return {
    isSample: true,
    facts: facts(doc, SAMPLE_RUNNING_PIPELINE.facts),
    lifecycle: lifecycleFromStatus(doc),
    summary: "",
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
        lifecycle: SAMPLE_INDEXED_PIPELINE.lifecycle.map((step, index) =>
          index === 0 ? { ...step, detail: doc.uploadedAt } : index === 1 ? { ...step, detail: ISSUERS[doc.categoryId] } : step
        ),
        summary: doc.description || SAMPLE_INDEXED_PIPELINE.summary,
        related: [],
        config: { ...SAMPLE_INDEXED_PIPELINE.config, inheritedFrom: doc.categoryName },
      };
  }
}
