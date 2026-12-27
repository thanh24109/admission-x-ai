export type KnowledgeDocumentFileType =
  | "pdf"
  | "doc"
  | "docx"
  | "pptx"
  | "xlsx"
  | "jpg"
  | "png";
export type KnowledgeDocumentStatus = "indexed" | "processing" | "pending" | "failed";

/** The three status groups of the document pipeline (docs/ingestion/01-audit.md §2.3). */
export type ExtractionStatus = "uploaded" | "extracting" | "needs_vlm" | "extracted" | "extraction_failed";
export type ReviewStatus =
  | "not_reviewed"
  | "needs_extraction_review"
  | "extraction_approved"
  | "needs_curation_review"
  | "curation_approved"
  | "rejected";
export type IndexStatus = "not_indexed" | "indexing" | "indexed" | "index_failed";

/** State of the current extraction version of a document from the API. */
export interface DocumentPipelineState {
  extractionStatus: ExtractionStatus;
  reviewStatus: ReviewStatus;
  indexStatus: IndexStatus;
  pageCount: number | null;
  currentVersionId: string | null;
}

export interface KnowledgeDocument {
  id: string;
  /** Tiêu đề nhập tay khi tải lên; tài liệu cũ không có thì hiển thị tên tệp. */
  title?: string;
  filename: string;
  description: string;
  categoryId: string;
  categoryName: string;
  /** null for a document without an uploaded file. */
  fileType: KnowledgeDocumentFileType | null;
  fileSizeBytes: number;
  status: KnowledgeDocumentStatus;
  uploadedAt: string;
  fileUrl?: string;
  errorMessage?: string;
  keywords?: string[];
  /** Full name of the account that uploaded the file. */
  uploadedBy?: string;
  /** Fields of the design the API does not store yet; only sample documents have them. */
  sample?: KnowledgeDocumentSampleInfo;
  /** Pipeline state; only documents from the API have it. */
  pipeline?: DocumentPipelineState;
  /** Legal metadata and chunks; only documents from the API have it (docs/rag-epu/PLAN.md). */
  meta?: KnowledgeDocumentMeta;
}

/** Where a document comes from: uploaded on the web, or imported from the EPU corpus (read only). */
export type DocumentOrigin = "upload" | "epu_corpus";
export type DocumentValidityValue = "in_force" | "transitional" | "to_verify" | "superseded";

export interface KnowledgeDocumentMeta {
  origin: DocumentOrigin;
  docCode?: string;
  docType?: "regulation" | "guide" | "form";
  issuingNumber?: string;
  /** dd/mm/yyyy */
  issuedOn?: string;
  /** dd/mm/yyyy: posted on the student portal. */
  postedOn?: string;
  /** How the corpus cut it: by_article | by_heading | by_step | form. */
  structureKind?: string;
  validity: DocumentValidityValue;
  validityNote?: string;
  sourceUrl?: string;
  cohortFrom?: number;
  cohortTo?: number;
  /** Chunks of the current version (what the chat searches). */
  chunkCount: number;
}

/** "ok": in force, "warning": ends within 14 days, "expired", "missing": metadata incomplete. */
export type ValidityTone = "ok" | "warning" | "expired" | "missing";

/**
 * Steps of the design that the API has no status for: waiting for approval, retired (vectors
 * removed, file kept) and attachment (a form sent as a download link, not embedded).
 */
export type SampleStage = "review" | "retired" | "attachment";

export interface KnowledgeDocumentSampleInfo {
  stage?: SampleStage;
  /** Other moments of a sample shown on their own state screens, not as rows of the list. */
  hiddenFromList?: boolean;
  /** "27/10/2026 09:12"; the list shows the upload date when absent. */
  updatedAt?: string;
  docNumber?: string;
  docType: string;
  pageCount?: number;
  validity: { label: string; note: string; tone: ValidityTone };
  /** null: not chunked (still running, failed, or a form that is not embedded). */
  chunks: number | null;
  /** Progress of the run in progress; `stage` feeds the "Embedding ×2" figure. */
  progress?: { percent: number; stage: string; note: string };
  /** Replaces the generic note under the status badge. */
  statusNote?: string;
  /** "1 biểu mẫu đính kèm", "Đính kèm của 3863/TB-ĐHĐL"... */
  relation?: string;
}

/** A document category as offered in the selects of /admin/documents. */
export interface CategoryOption {
  id: string;
  name: string;
}

export type UploadValidationStatus = "valid" | "duplicate" | "oversized" | "unsupported";

export interface UploadQueueItem {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  fileType: KnowledgeDocumentFileType | "unsupported";
  title: string;
  categoryId: string;
  description: string;
  /** Comma-separated keywords as typed; normalised when uploading. */
  keywordsText: string;
  status: UploadValidationStatus;
  errorMessage?: string;
  /** Message of the server when this file was refused (duplicate, content mismatch...). */
  uploadError?: string;
  /** Metadata of the design the API does not store yet; filled in demo mode only. */
  details?: UploadDetails;
}

/** Fields of the upload artboard (02) beyond title, category, description and keywords. */
export interface UploadDetails {
  docNumber: string;
  docType: string;
  issuer: string;
  /** "dd/mm/yyyy" as typed. */
  issuedAt: string;
  validFrom: string;
  validTo: string;
  noExpiry: boolean;
  /** Comma-separated, as typed. */
  audienceText: string;
  visibility: "public" | "internal";
  /** Title of the document this one replaces; "" for none. */
  replaces: string;
  attachmentsText: string;
  afterUpload: "review" | "run";
  /** "4 trang · có text layer", "nhận diện là biểu mẫu". */
  fileNote: string;
  /** Fields read from the first page; the form marks them "Tự điền". */
  autoFilled: (keyof UploadDetails | "title")[];
}

export type KnowledgeSortOption =
  | "newest"
  /** Sample documents only: validity ending soonest first. */
  | "expiring"
  | "oldest"
  | "name_asc"
  | "name_desc"
  | "size_asc"
  | "size_desc";

export interface KnowledgeFilterState {
  search: string;
  category: string;
  fileType: string;
  status: string;
  sortBy: KnowledgeSortOption;
  /** Sample documents only: "decision" | "notice" | "form" | "other". */
  docType?: string;
  /** Sample documents only: "valid" | "expiring" | "expired". */
  validity?: string;
  /** API documents: "upload" | "epu_corpus". */
  origin?: string;
  /** API documents: in_force | transitional | to_verify | superseded. */
  documentValidity?: string;
}

export interface KnowledgeStatsData {
  total: number;
  /** Documents uploaded in the last 7 days. */
  addedLast7Days: number;
  indexed: number;
  /** e.g. "95,2%" of all documents. */
  indexedPercent: string;
  /** Waiting or being processed. */
  pending: number;
  /** Of `pending`, those being processed right now. */
  processing: number;
  failed: number;
  /** Documents per file format, most common first. */
  formats?: { label: string; count: number }[];
  /** API: documents the chat answers from (approved, indexed, not archived or superseded). */
  serving?: number;
  /** API: documents per validity (in_force, transitional, to_verify, superseded). */
  byValidity?: Partial<Record<DocumentValidityValue, number>>;
  /** Sample statistics only: documents whose validity ends within 14 days. */
  expiringSoon?: { count: number; note: string };
  /** Sample statistics only: documents waiting for approval / retired. */
  review?: number;
  retired?: number;
  /** Sample statistics only: "Embedding ×2 · Trích xuất ×1". */
  processingStages?: string;
}
