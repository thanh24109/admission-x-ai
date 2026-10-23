import {
  DocumentProcessingDetails,
  ProcessingStage,
  ProcessingLogItem,
} from "@/types/documentProcessing";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { INITIAL_KNOWLEDGE_DOCUMENTS } from "./knowledgeDocumentsMock";

/**
 * Dữ liệu mẫu tiến trình xử lý RAG chi tiết cho tài liệu kdoc-14 (Quy định miễn giảm học phí)
 */
export const SAMPLE_PROCESSING_KDOC_14: DocumentProcessingDetails = {
  documentId: "kdoc-14",
  status: "running",
  progressPercent: 68,
  currentStageIndex: 4, // Đang ở Stage 4: Tạo embedding
  currentStageName: "Tạo embedding vector",
  startedAt: "10/03/2024 11:00:15",
  elapsedTime: "00:02:45",
  metadata: {
    filename: "Quy định miễn giảm học phí cho đối tượng chính sách.pdf",
    categoryName: "Học phí & học bổng",
    fileType: "PDF",
    fileSize: "1.4 MB",
    pageCount: 28,
    language: "Tiếng Việt (vi-VN)",
    uploader: "Phòng Đào tạo (Admin)",
    startedAt: "10/03/2024 11:00:15",
    lastUpdatedAt: "10/03/2024 11:02:45",
    embeddingModel: "text-embedding-3-small (OpenAI)",
    embeddingDimensions: 1536,
    chunkSize: 512,
    chunkOverlap: 64,
    vectorCollection: "epu_academic_knowledge_v1",
    ocrFallbackUsed: false,
  },
  metrics: {
    totalPages: 28,
    extractedPages: 28,
    chunkCount: 386,
    embeddedChunkCount: 262,
    indexedVectorCount: 262,
  },
  stages: [
    {
      id: "upload",
      stageNumber: 1,
      name: "Tải file lên",
      subDescription: "Nhận file, kiểm tra tính toàn vẹn và lưu trữ an toàn",
      status: "completed",
      startedAt: "11:00:15",
      completedAt: "11:00:18",
      durationSeconds: 3,
      details: [
        "File nhận: Quy định miễn giảm học phí cho đối tượng chính sách.pdf",
        "Xác thực định dạng MIME: application/pdf (Hợp lệ)",
        "Kiểm tra mã băm SHA-256: 7d8f921... hoàn tất",
        "Lưu trữ thành công trên kho lưu trữ đám mây EPU Storage",
      ],
    },
    {
      id: "extract",
      stageNumber: 2,
      name: "Trích xuất nội dung",
      subDescription: "Phân tích PDF, bóc tách text layer và cấu trúc phân trang",
      status: "completed",
      startedAt: "11:00:19",
      completedAt: "11:00:46",
      durationSeconds: 27,
      details: [
        "Khởi tạo parser PDF native (PyMuPDF / pdfplumber)",
        "Trích xuất thành công 28/28 trang văn bản",
        "Bóc tách 14 bảng biểu (tables) và 4 danh sách điều khoản",
        "Không cần kích hoạt OCR fallback (text layer đạt 100%)",
      ],
      metrics: {
        "Trang trích xuất": "28 / 28",
        "Tổng từ": "14.280 từ",
        "Ký tự": "89.420 ký tự",
      },
    },
    {
      id: "chunk",
      stageNumber: 3,
      name: "Chia chunk",
      subDescription: "Phân mảnh văn bản theo ngữ cảnh, điều khoản và trang",
      status: "completed",
      startedAt: "11:00:47",
      completedAt: "11:01:05",
      durationSeconds: 18,
      details: [
        "Áp dụng chiến lược: RecursiveCharacterTextSplitter",
        "Cấu hình: Chunk size = 512 tokens, Overlap = 64 tokens",
        "Ngắt theo cấu trúc pháp lý: Điều, Khoản, Điểm",
        "Tạo thành công 386 chunks có gán metadata số trang",
      ],
      metrics: {
        "Tổng chunk": 386,
        "Độ dài trung bình": "342 tokens",
      },
    },
    {
      id: "embedding",
      stageNumber: 4,
      name: "Tạo embedding",
      subDescription: "Chuyển đổi text chunk thành vector 1536 chiều bằng AI model",
      status: "running",
      startedAt: "11:01:06",
      details: [
        "Mô hình embedding: text-embedding-3-small",
        "Batch size: 64 chunks / batch (Tổng 6 batches)",
        "Đã xử lý batch 1, 2, 3, 4 (262 / 386 chunks)",
        "Đang tính toán vector cho batch 5...",
      ],
      metrics: {
        "Đã embedding": "262 / 386",
        "Tốc độ": "42 chunk/giây",
      },
    },
    {
      id: "indexing",
      stageNumber: 5,
      name: "Index vào Vector DB",
      subDescription: "Nạp vector và metadata vào cơ sở dữ liệu pgvector / Qdrant",
      status: "pending",
      details: [
        "Collection đích: epu_academic_knowledge_v1",
        "Chuẩn bị upsert HNSW index với metric Cosine similarity",
        "Chờ embedding hoàn tất các batch còn lại",
      ],
    },
    {
      id: "completed",
      stageNumber: 6,
      name: "Hoàn thành",
      subDescription: "Kiểm tra độ phủ index và sẵn sàng cho RAG Chatbot",
      status: "pending",
      details: [
        "Chờ kiểm duyệt và kích hoạt trạng thái sẵn sàng phục vụ",
      ],
    },
  ],
  logs: [
    {
      id: "log-1",
      timestamp: "11:02:40",
      stage: "Embedding",
      level: "INFO",
      message: "Đang xử lý batch 5 (chunks #257 - #320)...",
    },
    {
      id: "log-2",
      timestamp: "11:02:18",
      stage: "Embedding",
      level: "SUCCESS",
      message: "Batch 4 (chunks #193 - #256) embedding hoàn tất, trả về 64 vectors 1536d.",
    },
    {
      id: "log-3",
      timestamp: "11:01:45",
      stage: "Embedding",
      level: "SUCCESS",
      message: "Batch 3 (chunks #129 - #192) hoàn tất trong 840ms.",
    },
    {
      id: "log-4",
      timestamp: "11:01:05",
      stage: "Chunking",
      level: "SUCCESS",
      message: "Phân mảnh văn bản kết thúc: 386 chunks được tạo với đầy đủ page metadata.",
    },
    {
      id: "log-5",
      timestamp: "11:00:46",
      stage: "Extraction",
      level: "SUCCESS",
      message: "Bóc tách xong 28 trang PDF: 14.280 từ, 100% text layer sạch.",
    },
    {
      id: "log-6",
      timestamp: "11:00:18",
      stage: "Upload",
      level: "INFO",
      message: "File được tải lên an toàn tại EPU Storage (1.468.006 bytes).",
    },
  ],
};

/**
 * Trả về thông tin tiến trình xử lý cho bất kỳ tài liệu nào
 */
export function getDocumentProcessingMock(
  docId: string,
  docOverride?: Partial<KnowledgeDocument>
): DocumentProcessingDetails {
  // Tìm tài liệu trong danh sách cơ sở
  const baseDoc =
    INITIAL_KNOWLEDGE_DOCUMENTS.find((d) => d.id === docId) || {
      id: docId,
      filename: "Quy định miễn giảm học phí cho đối tượng chính sách.pdf",
      categoryName: "Học phí & học bổng",
      fileType: "pdf",
      fileSizeBytes: 1468006,
      status: "processing",
      uploadedAt: "2024-03-10 11:00",
      ...docOverride,
    };

  const status = docOverride?.status || baseDoc.status;

  // Trường hợp tài liệu cụ thể kdoc-14 khi đang xử lý
  if (docId === "kdoc-14" && status === "processing") {
    return SAMPLE_PROCESSING_KDOC_14;
  }

  // Trường hợp tài liệu đã index hoàn tất
  if (status === "indexed") {
    const pageCount = 28;
    const chunkCount = 386;
    return {
      documentId: docId,
      status: "completed",
      progressPercent: 100,
      currentStageIndex: 6,
      currentStageName: "Đã hoàn thành và sẵn sàng tra cứu",
      startedAt: `${baseDoc.uploadedAt}:15`,
      elapsedTime: "00:03:12",
      metadata: {
        filename: baseDoc.filename,
        categoryName: baseDoc.categoryName || "Quy chế đào tạo",
        fileType: (baseDoc.fileType || "pdf").toUpperCase(),
        fileSize: "1.4 MB",
        pageCount,
        language: "Tiếng Việt (vi-VN)",
        uploader: "Phòng Đào tạo (Admin)",
        startedAt: `${baseDoc.uploadedAt}:15`,
        lastUpdatedAt: `${baseDoc.uploadedAt}:48`,
        embeddingModel: "text-embedding-3-small (OpenAI)",
        embeddingDimensions: 1536,
        chunkSize: 512,
        chunkOverlap: 64,
        vectorCollection: "epu_academic_knowledge_v1",
        ocrFallbackUsed: false,
      },
      metrics: {
        totalPages: pageCount,
        extractedPages: pageCount,
        chunkCount,
        embeddedChunkCount: chunkCount,
        indexedVectorCount: chunkCount,
      },
      stages: [
        {
          id: "upload",
          stageNumber: 1,
          name: "Tải file lên",
          subDescription: "Nhận file, kiểm tra tính toàn vẹn và lưu trữ an toàn",
          status: "completed",
          startedAt: "08:30:00",
          completedAt: "08:30:04",
          durationSeconds: 4,
          details: ["File đã lưu trữ an toàn tại kho lưu trữ EPU."],
        },
        {
          id: "extract",
          stageNumber: 2,
          name: "Trích xuất nội dung",
          subDescription: "Bóc tách text layer và cấu trúc phân trang",
          status: "completed",
          startedAt: "08:30:05",
          completedAt: "08:30:35",
          durationSeconds: 30,
          details: [`Trích xuất thành công ${pageCount}/${pageCount} trang văn bản.`],
        },
        {
          id: "chunk",
          stageNumber: 3,
          name: "Chia chunk",
          subDescription: "Phân mảnh văn bản theo ngữ cảnh và điều khoản",
          status: "completed",
          startedAt: "08:30:36",
          completedAt: "08:31:02",
          durationSeconds: 26,
          details: [`Tạo thành công ${chunkCount} chunks.`],
        },
        {
          id: "embedding",
          stageNumber: 4,
          name: "Tạo embedding",
          subDescription: "Chuyển đổi text chunk thành vector 1536 chiều",
          status: "completed",
          startedAt: "08:31:03",
          completedAt: "08:32:15",
          durationSeconds: 72,
          details: [`Tất cả ${chunkCount} chunks đã được tạo vector.`],
        },
        {
          id: "indexing",
          stageNumber: 5,
          name: "Index vào Vector DB",
          subDescription: "Nạp vector và metadata vào pgvector",
          status: "completed",
          startedAt: "08:32:16",
          completedAt: "08:33:05",
          durationSeconds: 49,
          details: ["Index HNSW hoàn tất và xác thực tính tra cứu."],
        },
        {
          id: "completed",
          stageNumber: 6,
          name: "Hoàn thành",
          subDescription: "Tài liệu sẵn sàng phục vụ sinh viên hỏi đáp",
          status: "completed",
          startedAt: "08:33:06",
          completedAt: "08:33:12",
          durationSeconds: 6,
          details: ["Đã kích hoạt nguồn tri thức vào bộ nhớ RAG."],
        },
      ],
      logs: [
        {
          id: "log-c1",
          timestamp: "08:33:12",
          stage: "System",
          level: "SUCCESS",
          message: "Tài liệu đã được kích hoạt thành công cho RAG Chatbot EPU.",
        },
        {
          id: "log-c2",
          timestamp: "08:33:05",
          stage: "Indexing",
          level: "SUCCESS",
          message: "Index HNSW 386 vectors hoàn tất, độ trễ tra cứu trung bình 18ms.",
        },
        {
          id: "log-c3",
          timestamp: "08:32:15",
          stage: "Embedding",
          level: "SUCCESS",
          message: "Hoàn tất sinh vector cho 386/386 chunks.",
        },
        {
          id: "log-c4",
          timestamp: "08:30:35",
          stage: "Extraction",
          level: "SUCCESS",
          message: "Trích xuất văn bản 28/28 trang sạch.",
        },
      ],
    };
  }

  // Trường hợp tài liệu bị lỗi (failed)
  if (status === "failed") {
    return {
      documentId: docId,
      status: "failed",
      progressPercent: 32,
      currentStageIndex: 2,
      currentStageName: "Lỗi trích xuất nội dung",
      startedAt: `${baseDoc.uploadedAt}:00`,
      elapsedTime: "00:01:10",
      metadata: {
        filename: baseDoc.filename,
        categoryName: baseDoc.categoryName || "Thủ tục hành chính",
        fileType: (baseDoc.fileType || "pdf").toUpperCase(),
        fileSize: "2.1 MB",
        pageCount: 12,
        language: "Tiếng Việt (vi-VN)",
        uploader: "Phòng Đào tạo (Admin)",
        startedAt: `${baseDoc.uploadedAt}:00`,
        lastUpdatedAt: `${baseDoc.uploadedAt}:10`,
        embeddingModel: "text-embedding-3-small",
        embeddingDimensions: 1536,
        chunkSize: 512,
        chunkOverlap: 64,
        vectorCollection: "epu_academic_knowledge_v1",
        ocrFallbackUsed: true,
      },
      metrics: {
        totalPages: 12,
        extractedPages: 2,
        chunkCount: 0,
        embeddedChunkCount: 0,
        indexedVectorCount: 0,
      },
      stages: [
        {
          id: "upload",
          stageNumber: 1,
          name: "Tải file lên",
          subDescription: "Nhận file, kiểm tra tính toàn vẹn và lưu trữ",
          status: "completed",
          startedAt: "09:50:00",
          completedAt: "09:50:05",
          durationSeconds: 5,
        },
        {
          id: "extract",
          stageNumber: 2,
          name: "Trích xuất nội dung",
          subDescription: "Bóc tách text layer và cấu trúc phân trang",
          status: "failed",
          startedAt: "09:50:06",
          completedAt: "09:51:10",
          errorMessage:
            baseDoc.errorMessage ||
            "Lỗi OCR: Tệp PDF dạng bản quét mờ không có text layer, cần quét lại chất lượng cao.",
        },
        {
          id: "chunk",
          stageNumber: 3,
          name: "Chia chunk",
          subDescription: "Phân mảnh văn bản theo ngữ cảnh",
          status: "skipped",
        },
        {
          id: "embedding",
          stageNumber: 4,
          name: "Tạo embedding",
          subDescription: "Chuyển đổi text chunk thành vector",
          status: "skipped",
        },
        {
          id: "indexing",
          stageNumber: 5,
          name: "Index vào Vector DB",
          subDescription: "Nạp vector vào database",
          status: "skipped",
        },
        {
          id: "completed",
          stageNumber: 6,
          name: "Hoàn thành",
          subDescription: "Kiểm tra và kích hoạt",
          status: "skipped",
        },
      ],
      logs: [
        {
          id: "log-f1",
          timestamp: "09:51:10",
          stage: "Extraction",
          level: "ERROR",
          message:
            baseDoc.errorMessage ||
            "Lỗi OCR: Tệp PDF dạng bản quét mờ không có text layer, cần quét lại chất lượng cao.",
        },
        {
          id: "log-f2",
          timestamp: "09:50:35",
          stage: "Extraction",
          level: "WARNING",
          message: "Không tìm thấy native text layer, thử nghiệm kích hoạt OCR engine...",
        },
        {
          id: "log-f3",
          timestamp: "09:50:05",
          stage: "Upload",
          level: "SUCCESS",
          message: "Tải lên file thành công.",
        },
      ],
    };
  }

  // Trường hợp mặc định (đang xử lý)
  return SAMPLE_PROCESSING_KDOC_14;
}
