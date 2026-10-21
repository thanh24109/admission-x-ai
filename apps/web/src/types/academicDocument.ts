export type DocumentCategory =
  | "Tất cả"
  | "Quy chế đào tạo"
  | "Học phí & học bổng"
  | "Lịch học & thi"
  | "Thủ tục hành chính"
  | "Biểu mẫu"
  | "Khác";

export type DocumentSortOption = "newest" | "oldest" | "title_asc" | "title_desc";

export interface DocumentTocItem {
  id: string;
  title: string;
  page: number;
  level?: number;
}

export interface AcademicDocument {
  id: string;
  slug?: string;
  title: string;
  description: string;
  category: DocumentCategory;
  categoryTag?: string;
  fileType: "pdf" | "docx";
  pageCount?: number;
  fileSize?: string;
  effectiveDate?: string;
  effectiveDescription?: string;
  createdAt?: string;
  keywords?: string[];
  downloadUrl?: string;
  fileUrl?: string;

  // Metadata Card Fields
  documentNumber?: string;
  issuingAuthority?: string;
  issuedAt?: string;
  version?: string;
  language?: string;
  viewCount?: number;
  downloadCount?: number;

  // Relations & Outline
  relatedDocumentIds?: string[];
  tableOfContents?: DocumentTocItem[];
}

export interface DocumentFilterState {
  searchQuery: string;
  selectedCategory: DocumentCategory;
  sortBy: DocumentSortOption;
  currentPage: number;
}
