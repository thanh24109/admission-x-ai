import type {
  AIModel,
  KnowledgeSource,
  RetrievalConfig,
  AIPrompt,
  PromptTestMock,
} from "../types/aiConfig.ts";

export const MOCK_AI_MODELS: AIModel[] = [
  {
    id: "model-gpt-4o",
    name: "GPT-4o",
    provider: "openai",
    providerLabel: "OpenAI",
    modelId: "gpt-4o",
    description: "Mô hình đa phương thức hàng đầu của OpenAI, tối ưu cho suy luận logic cao cấp và bám sát tài liệu RAG.",
    isDefault: true,
    isActive: true,
    contextWindow: 128000,
    maxOutputTokensLimit: 4096,
    supportedFeatures: {
      streaming: true,
      jsonMode: true,
      seed: true,
      systemOverride: true,
      frequencyPenalty: true,
      presencePenalty: true,
    },
    inferenceParams: {
      temperature: 0.3,
      topP: 0.9,
      maxOutputTokens: 2048,
      frequencyPenalty: 0.0,
      presencePenalty: 0.0,
    },
    limitsAndPerformance: {
      requestTimeoutSec: 60,
      maxRetries: 3,
      maxConcurrentRequests: 5,
      streaming: true,
      maxInputTokens: 8192,
    },
    advancedOptions: {
      responseFormat: "text",
      seed: 42,
      stopSequences: ["<|endoftext|>", "### Câu hỏi mới:"],
      systemInstructionOverride: true,
      fallbackModelId: "model-gpt-4o-mini",
    },
    updatedAt: "05/11/2026 14:30",
  },
  {
    id: "model-gpt-4o-mini",
    name: "GPT-4o mini",
    provider: "openai",
    providerLabel: "OpenAI",
    modelId: "gpt-4o-mini",
    description: "Phiên bản gọn nhẹ, tốc độ phản hồi cực nhanh và chi phí tối ưu cho các câu hỏi thường gặp của sinh viên.",
    isDefault: false,
    isActive: true,
    contextWindow: 128000,
    maxOutputTokensLimit: 4096,
    supportedFeatures: {
      streaming: true,
      jsonMode: true,
      seed: true,
      systemOverride: true,
      frequencyPenalty: true,
      presencePenalty: true,
    },
    inferenceParams: {
      temperature: 0.2,
      topP: 0.9,
      maxOutputTokens: 1500,
      frequencyPenalty: 0.0,
      presencePenalty: 0.0,
    },
    limitsAndPerformance: {
      requestTimeoutSec: 45,
      maxRetries: 3,
      maxConcurrentRequests: 8,
      streaming: true,
      maxInputTokens: 8192,
    },
    advancedOptions: {
      responseFormat: "text",
      seed: null,
      stopSequences: ["<|endoftext|>"],
      systemInstructionOverride: false,
      fallbackModelId: "model-gemini-1-5-pro",
    },
    updatedAt: "04/11/2026 10:15",
  },
  {
    id: "model-gemini-1-5-pro",
    name: "Gemini 1.5 Pro",
    provider: "google",
    providerLabel: "Google",
    modelId: "gemini-1.5-pro-latest",
    description: "Ngữ cảnh cực lớn lên đến 1 triệu tokens, phù hợp đọc hiểu toàn bộ quy chế và văn bản học vụ dài của EPU.",
    isDefault: false,
    isActive: true,
    contextWindow: 1000000,
    maxOutputTokensLimit: 8192,
    supportedFeatures: {
      streaming: true,
      jsonMode: true,
      seed: false, // Google Gemini 1.5 doesn't expose fixed seed in standard endpoint
      systemOverride: true,
      frequencyPenalty: false,
      presencePenalty: false,
    },
    inferenceParams: {
      temperature: 0.35,
      topP: 0.95,
      maxOutputTokens: 4096,
      frequencyPenalty: 0.0,
      presencePenalty: 0.0,
    },
    limitsAndPerformance: {
      requestTimeoutSec: 90,
      maxRetries: 3,
      maxConcurrentRequests: 4,
      streaming: true,
      maxInputTokens: 32000,
    },
    advancedOptions: {
      responseFormat: "text",
      seed: null,
      stopSequences: ["User:"],
      systemInstructionOverride: true,
      fallbackModelId: "model-gpt-4o",
    },
    updatedAt: "03/11/2026 16:40",
  },
  {
    id: "model-llama-3-1-70b",
    name: "Llama 3.1 70B",
    provider: "meta",
    providerLabel: "Meta",
    modelId: "meta/llama-3.1-70b-instruct",
    description: "Mô hình mã nguồn mở hiệu năng cao, tự triển khai on-premise đảm bảo bảo mật dữ liệu nội bộ EPU.",
    isDefault: false,
    isActive: true,
    contextWindow: 128000,
    maxOutputTokensLimit: 4096,
    supportedFeatures: {
      streaming: true,
      jsonMode: false,
      seed: true,
      systemOverride: true,
      frequencyPenalty: true,
      presencePenalty: true,
    },
    inferenceParams: {
      temperature: 0.3,
      topP: 0.85,
      maxOutputTokens: 2048,
      frequencyPenalty: 0.1,
      presencePenalty: 0.1,
    },
    limitsAndPerformance: {
      requestTimeoutSec: 60,
      maxRetries: 2,
      maxConcurrentRequests: 6,
      streaming: true,
      maxInputTokens: 8192,
    },
    advancedOptions: {
      responseFormat: "text",
      seed: 1234,
      stopSequences: ["<|eot_id|>"],
      systemInstructionOverride: true,
      fallbackModelId: "model-gpt-4o-mini",
    },
    updatedAt: "02/11/2026 09:20",
  },
];

export const MOCK_KNOWLEDGE_SOURCES: KnowledgeSource[] = [
  {
    id: "source-rag-docs",
    name: "Kho tri thức RAG – Tài liệu học vụ đã xử lý",
    type: "rag",
    typeLabel: "Tài liệu RAG",
    description: "Văn bản quyết định, quy chế đào tạo, chương trình khung, hướng dẫn sinh viên EPU đã được trích xuất và tạo vector index.",
    priority: 1,
    isEnabled: true,
    status: "active",
    itemCount: 45,
    lastIndexedAt: "26/10/2026 16:30",
    updatedAt: "05/11/2026 11:00",
  },
  {
    id: "source-cms-content",
    name: "Nội dung tuyển sinh (CMS)",
    type: "cms",
    typeLabel: "Tin bài CMS",
    description: "Thông báo tuyển sinh mới nhất, đề án tuyển sinh các hệ đào tạo, học phí và học bổng cập nhật từ cổng thông tin trường.",
    priority: 2,
    isEnabled: true,
    status: "active",
    itemCount: 82,
    lastIndexedAt: "04/11/2026 09:00",
    updatedAt: "04/11/2026 09:15",
  },
  {
    id: "source-faq-library",
    name: "Câu hỏi thường gặp (FAQ)",
    type: "faq",
    typeLabel: "Thư viện FAQ",
    description: "Bộ câu hỏi - đáp chuẩn hóa được phòng Đào tạo và Công tác sinh viên EPU phê duyệt sẵn.",
    priority: 3,
    isEnabled: true,
    status: "active",
    itemCount: 160,
    lastIndexedAt: "02/11/2026 14:00",
    updatedAt: "02/11/2026 14:20",
  },
  {
    id: "source-policy-rules",
    name: "Quy định & chính sách – Hướng dẫn chuẩn hóa",
    type: "policy",
    typeLabel: "Chính sách & Quy định",
    description: "Các quy định pháp lý, chính sách miễn giảm học phí của Bộ Giáo dục và Đào tạo cùng quy định đặc thù ngành điện lực.",
    priority: 4,
    isEnabled: true,
    status: "active",
    itemCount: 28,
    lastIndexedAt: "28/10/2026 08:30",
    updatedAt: "01/11/2026 17:00",
  },
];

export const MOCK_RETRIEVAL_CONFIG: RetrievalConfig = {
  similarityThreshold: 0.75,
  topK: 5,
  retrievalMode: "hybrid",
  minEvidenceScore: 0.6,
  rules: {
    prioritizeIndexedDocs: true,
    requireCitations: true,
    preventHallucination: true,
    allowFaqFallback: true,
    notifyWhenNoDocFound: true,
  },
  updatedAt: "05/11/2026 15:45",
};

export const MOCK_AI_PROMPTS: AIPrompt[] = [
  {
    id: "prompt-system-default",
    name: "Prompt hệ thống (mặc định)",
    type: "system",
    typeLabel: "Chỉ thị hệ thống",
    description: "Định nghĩa danh tính, phạm vi thẩm quyền và quy tắc ứng xử cốt lõi của Trợ lý AI EPU.",
    isDefault: true,
    isApplied: true,
    content: `Bạn là trợ lý AI tư vấn học vụ của Trường Đại học Điện lực (EPU).

Nhiệm vụ:
- Trả lời câu hỏi về quy chế đào tạo, học phí, học bổng, đăng ký học phần và các thủ tục học vụ.
- Ưu tiên sử dụng thông tin từ nguồn tri thức RAG được cung cấp.
- Chỉ sử dụng thông tin có căn cứ từ ngữ cảnh truy xuất.
- Không tự tạo ra quy định, số liệu hoặc thông tin không có trong tài liệu.
- Nếu không tìm thấy thông tin phù hợp, hãy thông báo rõ ràng.
- Khi sử dụng tài liệu, cần cung cấp trích dẫn và số trang nếu có.
- Trả lời bằng tiếng Việt, rõ ràng, dễ hiểu và phù hợp với sinh viên.

Ngữ cảnh tài liệu:
{context}

Lịch sử trò chuyện:
{chat_history}

Câu hỏi của sinh viên:
{question}`,
    defaultContent: `Bạn là trợ lý AI tư vấn học vụ của Trường Đại học Điện lực (EPU).

Nhiệm vụ:
- Trả lời câu hỏi về quy chế đào tạo, học phí, học bổng, đăng ký học phần và các thủ tục học vụ.
- Ưu tiên sử dụng thông tin từ nguồn tri thức RAG được cung cấp.
- Chỉ sử dụng thông tin có căn cứ từ ngữ cảnh truy xuất.
- Không tự tạo ra quy định, số liệu hoặc thông tin không có trong tài liệu.
- Nếu không tìm thấy thông tin phù hợp, hãy thông báo rõ ràng.
- Khi sử dụng tài liệu, cần cung cấp trích dẫn và số trang nếu có.
- Trả lời bằng tiếng Việt, rõ ràng, dễ hiểu và phù hợp với sinh viên.

Ngữ cảnh tài liệu:
{context}

Lịch sử trò chuyện:
{chat_history}

Câu hỏi của sinh viên:
{question}`,
    versions: [
      {
        id: "ver-1-3",
        version: "v1.3",
        updatedAt: "05/11/2026 14:10",
        author: "Admin - Nguyễn Quốc Huy",
        changeSummary: "Bổ sung quy tắc trích dẫn số trang và liên hệ phòng ban khi không tìm thấy tài liệu.",
        content: `Bạn là trợ lý AI tư vấn học vụ của Trường Đại học Điện lực (EPU).

Nhiệm vụ:
- Trả lời câu hỏi về quy chế đào tạo, học phí, học bổng, đăng ký học phần và các thủ tục học vụ.
- Ưu tiên sử dụng thông tin từ nguồn tri thức RAG được cung cấp.
- Chỉ sử dụng thông tin có căn cứ từ ngữ cảnh truy xuất.
- Không tự tạo ra quy định, số liệu hoặc thông tin không có trong tài liệu.
- Nếu không tìm thấy thông tin phù hợp, hãy thông báo rõ ràng.
- Khi sử dụng tài liệu, cần cung cấp trích dẫn và số trang nếu có.
- Trả lời bằng tiếng Việt, rõ ràng, dễ hiểu và phù hợp với sinh viên.

Ngữ cảnh tài liệu:
{context}

Lịch sử trò chuyện:
{chat_history}

Câu hỏi của sinh viên:
{question}`,
      },
      {
        id: "ver-1-2",
        version: "v1.2",
        updatedAt: "03/11/2026 09:30",
        author: "Admin - Lê Minh Đức",
        changeSummary: "Cập nhật hướng dẫn trả lời bằng giọng điệu hỗ trợ học vụ chuẩn mực.",
        content: `Bạn là trợ lý tư vấn học vụ của Trường Đại học Điện lực. Hãy trả lời câu hỏi của sinh viên dựa trên tài liệu học vụ EPU được cung cấp trong {context}. Tránh suy đoán thông tin ngoài văn bản.`,
      },
      {
        id: "ver-1-1",
        version: "v1.1",
        updatedAt: "01/11/2026 08:00",
        author: "Admin - Root SuperAdmin",
        changeSummary: "Prompt khởi tạo ban đầu cho hệ thống chatbot EPU.",
        content: `Bạn là chatbot hỗ trợ tuyển sinh và học vụ EPU. Trả lời câu hỏi của người dùng bằng tiếng Việt.`,
      },
    ],
    updatedAt: "05/11/2026 14:10",
  },
  {
    id: "prompt-academic-qa",
    name: "Prompt trả lời học vụ chuyên sâu",
    type: "academic_qa",
    typeLabel: "Tư vấn học vụ",
    description: "Áp dụng cho các truy vấn về điều kiện tốt nghiệp, bảo lưu, học lại, cảnh báo học vụ và quy đổi điểm.",
    isDefault: false,
    isApplied: true,
    content: `Bạn là Chuyên viên tư vấn học vụ ảo của {university_name}.

Quy chuẩn giải đáp:
1. Giải thích cụ thể theo từng Điều, Khoản trong Quy chế đào tạo tín chỉ hiện hành của trường.
2. Nêu rõ các mốc thời hạn (deadline) nộp đơn hoặc xét duyệt nếu tài liệu có đề cập.
3. Nếu vấn đề cần thủ tục trực tiếp, hướng dẫn sinh viên đến đúng phòng ban (Phòng Đào tạo / CTSV / Khoa).

Tài liệu căn cứ:
{context}

Lịch sử trao đổi:
{chat_history}

Câu hỏi:
{question}`,
    defaultContent: `Bạn là Chuyên viên tư vấn học vụ ảo của {university_name}.

Quy chuẩn giải đáp:
1. Giải thích cụ thể theo từng Điều, Khoản trong Quy chế đào tạo tín chỉ hiện hành của trường.
2. Nêu rõ các mốc thời hạn (deadline) nộp đơn hoặc xét duyệt nếu tài liệu có đề cập.
3. Nếu vấn đề cần thủ tục trực tiếp, hướng dẫn sinh viên đến đúng phòng ban (Phòng Đào tạo / CTSV / Khoa).

Tài liệu căn cứ:
{context}

Lịch sử trao đổi:
{chat_history}

Câu hỏi:
{question}`,
    versions: [
      {
        id: "ver-acad-1-0",
        version: "v1.0",
        updatedAt: "02/11/2026 11:20",
        author: "Admin - Phạm Thị Thu Hà",
        changeSummary: "Phiên bản chuẩn hóa giải đáp học vụ EPU.",
        content: `Bạn là Chuyên viên tư vấn học vụ ảo của {university_name}...`,
      },
    ],
    updatedAt: "02/11/2026 11:20",
  },
  {
    id: "prompt-admissions",
    name: "Prompt tuyển sinh & học bổng",
    type: "admissions",
    typeLabel: "Tuyển sinh",
    description: "Tập trung tư vấn phương thức xét tuyển, mã ngành, tổ hợp môn, chỉ tiêu và chính sách học bổng đầu vào.",
    isDefault: false,
    isApplied: true,
    content: `Bạn là Đại sứ tuyển sinh AI của Trường Đại học Điện lực (EPU).

Hướng dẫn trả lời:
- Cung cấp chính xác mã ngành tuyển sinh, tên chuyên ngành đào tạo, tổ hợp xét tuyển và mức điểm sàn/điểm chuẩn tham khảo.
- Giới thiệu các chương trình học bổng tân sinh viên (Học bổng EVN, NITORI, khuyến khích học tập).
- Duy trì thái độ thân thiện, nhiệt tình, khuyến khích thí sinh đăng ký nguyện vọng vào trường.

Dữ liệu tuyển sinh:
{context}

Câu hỏi thí sinh:
{question}`,
    defaultContent: `Bạn là Đại sứ tuyển sinh AI của Trường Đại học Điện lực (EPU).

Hướng dẫn trả lời:
- Cung cấp chính xác mã ngành tuyển sinh, tên chuyên ngành đào tạo, tổ hợp xét tuyển và mức điểm sàn/điểm chuẩn tham khảo.
- Giới thiệu các chương trình học bổng tân sinh viên (Học bổng EVN, NITORI, khuyến khích học tập).
- Duy trì thái độ thân thiện, nhiệt tình, khuyến khích thí sinh đăng ký nguyện vọng vào trường.

Dữ liệu tuyển sinh:
{context}

Câu hỏi thí sinh:
{question}`,
    versions: [
      {
        id: "ver-adm-1-0",
        version: "v1.0",
        updatedAt: "30/10/2026 15:00",
        author: "Admin - Nguyễn Quốc Huy",
        changeSummary: "Khởi tạo prompt tuyển sinh EPU 2026.",
        content: `Bạn là Đại sứ tuyển sinh AI của Trường Đại học Điện lực (EPU)...`,
      },
    ],
    updatedAt: "30/10/2026 15:00",
  },
  {
    id: "prompt-citation-format",
    name: "Prompt định dạng trích dẫn chuẩn",
    type: "citation_format",
    typeLabel: "Định dạng trích dẫn",
    description: "Quy định cú pháp đính kèm trích dẫn văn bản ở cuối câu trả lời cho mọi phản hồi từ RAG.",
    isDefault: false,
    isApplied: true,
    content: `Khi trích dẫn căn cứ văn bản từ {context}, bắt buộc tuân theo quy tắc:
1. Cuối mỗi luận điểm quan trọng, chèn mã nguồn trích dẫn dạng [Nguồn X].
2. Cuối câu trả lời, lập mục "📚 Tài liệu căn cứ:" liệt kê:
   - Tên đầy đủ của quyết định / quy chế.
   - Số hiệu văn bản và ngày ban hành.
   - Điều, Khoản hoặc Số trang tham chiếu.`,
    defaultContent: `Khi trích dẫn căn cứ văn bản từ {context}, bắt buộc tuân theo quy tắc:
1. Cuối mỗi luận điểm quan trọng, chèn mã nguồn trích dẫn dạng [Nguồn X].
2. Cuối câu trả lời, lập mục "📚 Tài liệu căn cứ:" liệt kê:
   - Tên đầy đủ của quyết định / quy chế.
   - Số hiệu văn bản và ngày ban hành.
   - Điều, Khoản hoặc Số trang tham chiếu.`,
    versions: [
      {
        id: "ver-cit-1-0",
        version: "v1.0",
        updatedAt: "28/10/2026 10:00",
        author: "Admin - Lê Minh Đức",
        changeSummary: "Thiết lập cấu trúc trích dẫn tài liệu học vụ.",
        content: `Khi trích dẫn căn cứ văn bản từ {context}...`,
      },
    ],
    updatedAt: "28/10/2026 10:00",
  },
];

export const MOCK_PROMPT_TEST_CASES: Record<string, PromptTestMock> = {
  "Sinh viên cần điều kiện gì để xét tốt nghiệp?": {
    question: "Sinh viên cần điều kiện gì để xét tốt nghiệp?",
    mockResponse:
      "Để được xét công nhận tốt nghiệp tại Trường Đại học Điện lực (EPU), sinh viên cần đáp ứng đầy đủ các điều kiện theo quy chế đào tạo hiện hành:\n\n1. Cho đến thời điểm xét tốt nghiệp không bị truy cứu trách nhiệm hình sự hoặc không đang trong thời gian bị kỷ luật ở mức đình chỉ học tập.\n2. Tích lũy đủ số tín chỉ và hoàn thành các học phần bắt buộc theo chương trình đào tạo của ngành học.\n3. Điểm trung bình chung tích lũy của toàn khóa học đạt từ 2,00 trở lên (theo thang điểm 4).\n4. Đạt chuẩn đầu ra về Ngoại ngữ (tiếng Anh) và Công nghệ thông tin theo quy định của nhà trường.\n5. Có chứng chỉ Giáo dục Quốc phòng - An ninh và Giáo dục Thể chất.\n6. Hoàn thành đầy đủ các nghĩa vụ học phí và lệ phí theo quy định.",
    citation: "Quyết định số 1835/QĐ-ĐHDL về Quy chế đào tạo trình độ đại học, Điều 24 (Trang 18).",
    score: 0.94,
  },
  "Học bổng khuyến khích học tập kỳ 1 tính như thế nào?": {
    question: "Học bổng khuyến khích học tập kỳ 1 tính như thế nào?",
    mockResponse:
      "Theo Quy định xét cấp học bổng khuyến khích học tập của EPU:\n\n- Điểm xét học bổng được tính căn cứ vào Điểm trung bình chung học tập (ĐTBCHT) và Điểm rèn luyện (ĐRL) của kỳ học trước đó.\n- Mức học bổng Xuất sắc: ĐTBCHT >= 3.6 và ĐRL >= 90 điểm.\n- Mức học bổng Giỏi: ĐTBCHT >= 3.2 và ĐRL >= 80 điểm.\n- Mức học bổng Khá: ĐTBCHT >= 2.5 và ĐRL >= 70 điểm.\n- Không có học phần nào bị điểm F trong kỳ xét duyệt.",
    citation: "Quyết định số 1018/QĐ-ĐHDL & Quyết định 1653/QĐ-ĐHDL về xét cấp học bổng sinh viên EPU.",
    score: 0.91,
  },
  "Học phí ngành Công nghệ thông tin là bao nhiêu một tín chỉ?": {
    question: "Học phí ngành Công nghệ thông tin là bao nhiêu một tín chỉ?",
    mockResponse:
      "Học phí hệ đại học chính quy ngành Công nghệ thông tin tại Trường Đại học Điện lực được thu theo số tín chỉ đăng ký của từng học kỳ theo lộ trình Nghị định 81/NĐ-CP và Quyết định ban hành mức thu học phí hàng năm của Hiệu trưởng. Sinh viên có thể tra cứu chi tiết mức học phí cụ thể của từng học phần trên Cổng thông tin sinh viên.",
    citation: "Quyết định số 1563/QĐ-ĐHDL ban hành mức thu học phí năm học 2026 - 2027.",
    score: 0.88,
  },
};
