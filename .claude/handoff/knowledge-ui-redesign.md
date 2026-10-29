# Bàn giao: refactor giao diện Kho tri thức RAG (29/10/2026)

Nguồn: phiên làm việc trên claude.ai (Cowork). File này để Claude Code nắm lại bối cảnh.

## Trạng thái
- Nhánh: `feat/knowledge-ui-redesign` (từ `main`), **chưa push** — chỉ push khi người dùng yêu cầu.
- Thiết kế gốc: artifact "Kho tri thức RAG – Thiết kế lại" (claude.ai), 16 artboard theo style hệ thống admin
  (Inter, primary `#0866F5`, chữ `#07164F`, nền `#F4F9FF`, viền `#E3ECF8`, card `rounded-2xl`, nút `rounded-xl`).
- Quyết định của người dùng: **chỉ làm frontend**. Trường API chưa có thì ẩn (không bịa số);
  phần chưa có API (pipeline, chunk, nhật ký, hàng đợi) dùng mock có nhãn "Dữ liệu minh họa";
  nút cần API chưa có thì disabled + title "Cần API pipeline".

## Commit (mỗi artboard một commit)
| Artboard | Route | Commit |
|---|---|---|
| 01 Danh sách | `/admin/documents` | 1b11922 |
| 02 Tải lên 2 cột | dialog | a9ffc33 |
| 03 Header + tab + Tổng quan | `/admin/documents/[id]?tab=overview` | 44a9e49 |
| 04 Xử lý & Nhật ký | `?tab=processing` | 47a37c2 |
| 05 Nội dung trích xuất | `?tab=extracted` | 0e49d12 |
| 06 Chunk & Kiểm thử | `?tab=chunks` | a962108 |
| 07 Cấu hình pipeline | `?tab=config` | 3552908 |
| 09 Hàng đợi xử lý | `/admin/documents/sync` | 0763855 |
| 10 Đang xử lý | `kdoc-15?tab=processing` | 2d9a504 |
| 11 Cần đối chiếu OCR | `kdoc-16?tab=extracted` | 7395a02 + fix 1cb8025 |
| 12 Lỗi | `kdoc-17?tab=processing` | 78bf8b1 |
Artboard 08 (vòng đời trạng thái) là tài liệu, không có màn hình.

## Bản đồ code (apps/web/src)
- Danh sách: `components/admin/knowledge/` — `KnowledgeSourcesContent`, `KnowledgeStatistics` (dải thống kê 1 hàng),
  `KnowledgeStatusTabs`, `KnowledgeFilters`, `KnowledgeBulkActionBar`, `KnowledgeDocumentsTable/Row`,
  `KnowledgeStatusBadge` (`KNOWLEDGE_STATUS_META`), `FileTypeTile`, `UploadDocumentDialog` + `UploadFileList` + `UploadMetadataForm`.
- Chi tiết: `app/admin/documents/[id]/DocumentDetailClient.tsx`; `components/admin/documents/detail/` —
  `DocumentDetailHeader`, `DocumentLifecycleStrip`, `DocumentDetailTabs` (`resolveDocumentTab`, alias logs→processing, citations→chunks),
  `DocumentOverviewTab`, `DocumentProcessingTab`, `DocumentExtractedTab`, `DocumentChunksTab`, `DocumentConfigTab`,
  trạng thái: `DocumentRunningView`, `DocumentReviewView`, `DocumentFailureView`, `StateHeaderActions`, `activeStateMeta`, `pipelineMeta`,
  dùng chung: `detailStyles`, `PipelineUnavailable`, `SampleDataNotice`.
- Hàng đợi: `app/admin/documents/sync/page.tsx`, `components/admin/knowledge/queue/ProcessingQueueContent.tsx`.
- Kiểu & dữ liệu: `types/documentPipeline.ts`, `types/processingQueue.ts`, `data/documentPipelineMock.ts` (284/QĐ, kdoc-14),
  `data/documentPipelineScenarios.ts` (1018/QĐ: kdoc-15/16/17), `data/processingQueueMock.ts`,
  `services/documentDetailService.getPipeline(id)` (uuid API → null), `lib/documentLifecycle.ts`, `lib/knowledgeDocuments.isApiDocumentId`.
- Đã xóa: `detail/viewer/*`, `detail/processing/*`, `DocumentLogsTab`, `SelectedFilesQueue`, mock/type processing & chunk cũ.
- Test mới: `apps/web/tests/documentLifecycle.test.ts` (đã thêm vào script `test`).

## Đã kiểm tra
- tsc sạch; eslint 0 lỗi (1 warning có sẵn ở `components/chat/AcademicChatWorkspace.tsx`); `npm --prefix apps/web test` 115/115.
- `next build` thành công (bản sao trên cloud); ảnh chụp 12 màn + dark mode + 390px: không lỗi console, không tràn ngang.

## Lưu ý
- Commit từ môi trường Linux phải dùng `git -c core.autocrlf=true` (repo lưu LF, Windows checkout CRLF).
- Còn tồn: mục "Nguồn tri thức" trên sidebar không sáng ở trang chi tiết (logic so khớp đường dẫn của `AdminSidebar`, có từ trước).
- `package-lock.json` gốc lệch với `package.json` (`npm ci` báo thiếu `@swc/helpers`) — có từ trước, chưa sửa.
- Bước tiếp theo khả dĩ: API pipeline/queue ở backend (theo `ADMISSION_X_AI_DOCUMENT_EXTRACTION_ARCHITECTURE.md`), rồi thay mock.
