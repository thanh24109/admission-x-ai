/**
 * SAMPLE DATA (dữ liệu minh họa) for /admin/documents/queue, after the "Hàng đợi xử lý" artboard.
 * There is no job queue on the API yet; replace with it when it exists.
 */
import { ProcessingQueueSnapshot } from "@/types/processingQueue";

export const SAMPLE_PROCESSING_QUEUE: ProcessingQueueSnapshot = {
  updatedAt: "11:42:30",
  workers: { busy: 3, total: 4 },
  waitingEta: "~11:52",
  completed24h: { count: 12, average: "3 phút 05 giây" },
  attention: [
    {
      kind: "error",
      label: "Lỗi · Trích xuất",
      title: "Quy chế đào tạo trình độ đại học · 1835/QĐ-ĐHĐL",
      detail: "OCR_DISABLED — trang 14–16 không có text layer nhưng OCR đang tắt trong cấu hình danh mục · 10:41",
      action: "Bật OCR & chạy lại",
      href: "/admin/documents/kdoc-22?tab=overview",
    },
    {
      kind: "awaiting_approval",
      label: "Chờ duyệt · 19 giờ",
      title: "Thông báo phối hợp làm việc với cơ quan công an · 3855/TB-ĐHĐL",
      detail: "Người duyệt: Phòng Công tác sinh viên · gửi lúc 26/10 16:05",
      action: "Nhắc người duyệt",
      href: "/admin/documents/kdoc-21?tab=overview",
    },
  ],
  running: [
    {
      title: "Quy chế xét, cấp học bổng dành cho sinh viên",
      subtitle: "1018/QĐ-ĐHĐL · bản scan 20 trang",
      kind: "Xử lý mới",
      step: "Bước 3/8 · OCR",
      percent: 41,
      detail: "Trang 12/20 · tin cậy TB 92%",
      startedAt: "11:41:08",
      eta: "còn ~2 phút",
      href: "/admin/documents/kdoc-15?tab=processing",
    },
    {
      title: "Thông báo đăng ký xét cấp học bổng tài trợ Tập đoàn Điện lực Việt Nam",
      subtitle: "3863/TB-ĐHĐL · 4 trang",
      kind: "Xử lý mới",
      step: "Bước 7/8 · Embedding",
      percent: 62,
      detail: "8/13 chunk",
      startedAt: "11:40:51",
      eta: "còn ~20 giây",
      href: "/admin/documents/kdoc-18?tab=processing",
    },
    {
      title: "Quy định miễn giảm học phí cho sinh viên",
      subtitle: "284/QĐ-ĐHĐL · đang phục vụ (v2)",
      kind: "Cập nhật · overlap 32",
      step: "Bước 8/8 · Lập chỉ mục",
      percent: 92,
      detail: "Vector v2 vẫn phục vụ đến khi xong",
      startedAt: "11:39:30",
      eta: "còn ~10 giây",
      href: "/admin/documents/kdoc-14?tab=processing",
    },
  ],
  waiting: [
    {
      title: "Quy định đánh giá kết quả rèn luyện sinh viên",
      subtitle: "331/QĐ-ĐHĐL · bản scan · dự kiến bắt đầu ~11:43",
      priority: "high",
    },
    {
      title: "Quy chế công tác sinh viên hệ đại học chính quy",
      subtitle: "1019/QĐ-ĐHĐL · có text layer · ~11:44",
      priority: "normal",
    },
    {
      title: "Thông báo đăng ký xét cấp học bổng NITORI năm 2026",
      subtitle: "3862/TB-ĐHĐL · embedding lại · ~11:46",
      priority: "low",
    },
  ],
  recent: [
    { outcome: "failed", label: "Lỗi", title: "Quy chế đào tạo trình độ đại học", detail: "Trích xuất · OCR_DISABLED", time: "10:41" },
    { outcome: "completed", label: "Hoàn tất", title: "Thông báo học bổng NITORI năm 2026", detail: "3 trang · 9 chunk · 2 phút 11 giây", time: "10:12" },
    { outcome: "skipped", label: "Bỏ qua embedding", title: "Đơn xin cấp học bổng EVN", detail: "Biểu mẫu → lưu làm tệp đính kèm", time: "09:12" },
    { outcome: "cancelled", label: "Đã huỷ", title: "Thông báo học bổng (bản tải trùng)", detail: "Huỷ bởi Quản trị viên (dev)", time: "09:05" },
  ],
};
