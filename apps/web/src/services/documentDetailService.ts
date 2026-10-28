import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { INITIAL_KNOWLEDGE_DOCUMENTS } from "@/data/knowledgeDocumentsMock";
import { SAMPLE_INDEXED_PIPELINE } from "@/data/documentPipelineMock";
import {
  SAMPLE_FAILED_PIPELINE,
  SAMPLE_REVIEW_PIPELINE,
  SAMPLE_RUNNING_PIPELINE,
} from "@/data/documentPipelineScenarios";
import { DocumentPipelineDetails } from "@/types/documentPipeline";
import { isApiDocumentId } from "@/lib/knowledgeDocuments";

/**
 * Service quản lý chi tiết tài liệu học vụ, tiến trình xử lý RAG và các chunks
 * Sẵn sàng kết nối API FastAPI / Supabase thực tế ở Phase B.
 */
/** Mock documents that have a sample pipeline (see the design artboards). */
const SAMPLE_PIPELINES: Record<string, DocumentPipelineDetails> = {
  "kdoc-14": SAMPLE_INDEXED_PIPELINE,
  "kdoc-15": SAMPLE_RUNNING_PIPELINE,
  "kdoc-16": SAMPLE_REVIEW_PIPELINE,
  "kdoc-17": SAMPLE_FAILED_PIPELINE,
};

class DocumentDetailService {
  /**
   * Lấy thông tin cơ bản của tài liệu theo ID
   */
  async getDocument(id: string): Promise<KnowledgeDocument | null> {
    // 1. Thử gọi API backend thực tế nếu có
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });
      if (res.ok) {
        return (await res.json()) as KnowledgeDocument;
      }
    } catch {
      // Backend chưa sẵn sàng, chuyển sang mock data
    }

    // 2. Fallback sang mock data đã định nghĩa
    const found = INITIAL_KNOWLEDGE_DOCUMENTS.find((d) => d.id === id);
    if (found) return found;

    // Nếu là ID tùy chọn (ví dụ người dùng nhập id trên URL), trả về mock fallback hợp lý
    return {
      id,
      filename: `Tài liệu học vụ ${id}.pdf`,
      description: "Tài liệu học vụ tra cứu quy chế và hướng dẫn sinh viên Trường Đại học Điện lực.",
      categoryId: "cat-01",
      categoryName: "Quy chế đào tạo",
      fileType: "pdf",
      fileSizeBytes: 1468006,
      status: "indexed",
      uploadedAt: "2024-03-10 11:00",
      fileUrl: "/asset/sample-academic-document.pdf",
    };
  }

  /**
   * Pipeline of the document (runs, pages, chunks, config). The API has no pipeline endpoint
   * yet: documents from the API get null, some mock documents get a sample pipeline.
   */
  async getPipeline(id: string): Promise<DocumentPipelineDetails | null> {
    return isApiDocumentId(id) ? null : SAMPLE_PIPELINES[id] ?? null;
  }

  /**
   * Gửi yêu cầu xử lý lại (Reprocess / Retry)
   */
  async retryProcessing(
    id: string
  ): Promise<{ success: boolean; message: string; isSimulated: boolean }> {
    try {
      const res = await fetch(`/api/documents/${id}/reprocess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        return {
          success: true,
          message: data.message || "Đã gửi yêu cầu xử lý lại tài liệu lên hệ thống.",
          isSimulated: false,
        };
      }
    } catch {
      // Backend chưa có endpoint reprocess
    }

    // Mô phỏng phản hồi an toàn frontend
    return {
      success: true,
      message:
        "Đã kích hoạt lại tiến trình bóc tách và vector indexing (mô phỏng frontend).",
      isSimulated: true,
    };
  }
}

export const documentDetailService = new DocumentDetailService();
