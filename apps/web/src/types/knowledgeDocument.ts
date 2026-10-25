export type KnowledgeDocumentFileType =
  | "pdf"
  | "doc"
  | "docx"
  | "pptx"
  | "xlsx"
  | "jpg"
  | "png";
export type KnowledgeDocumentStatus = "indexed" | "processing" | "pending" | "failed";

export interface KnowledgeDocument {
  id: string;
  /** Tiêu đề nhập tay khi tải lên; tài liệu cũ không có thì hiển thị tên tệp. */
  title?: string;
  filename: string;
  description: string;
  categoryId: string;
  categoryName: string;
  fileType: KnowledgeDocumentFileType;
  fileSizeBytes: number;
  status: KnowledgeDocumentStatus;
  uploadedAt: string;
  fileUrl?: string;
  errorMessage?: string;
  keywords?: string[];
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
  status: UploadValidationStatus;
  errorMessage?: string;
}

export type KnowledgeSortOption =
  | "newest"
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
}

export interface KnowledgeStatsData {
  total: number;
  totalTrend: string;
  indexed: number;
  indexedPercent: string;
  pending: number;
  pendingTrend: string;
  failed: number;
  failedTrend: string;
}
