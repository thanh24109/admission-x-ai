export type ChunkIndexingStatus = "indexed" | "pending" | "failed";

export interface DocumentChunk {
  id: string; // e.g. "kdoc-14-chunk-29"
  chunkIndex: number; // e.g. 29
  documentId: string;
  documentTitle: string;
  categoryName: string;
  content: string;
  pageNumber: number; // 1-indexed source page
  pageRange?: string; // e.g. "Trang 12"
  tokenCount: number;
  charCount: number;
  sectionTitle?: string;
  status: ChunkIndexingStatus;
  embeddingModel: string;
  vectorId: string;
  similarityScore?: number; // 0 - 1
  highlightText?: string; // Exact phrase or sentence for citation & PDF highlight
  boundingBox?: {
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface ChunkFilterOptions {
  searchQuery: string;
  pageFilter: number | "all";
  statusFilter: ChunkIndexingStatus | "all";
}
