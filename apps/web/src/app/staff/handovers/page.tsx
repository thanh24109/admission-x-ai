"use client";

import React, { useState } from "react";
import { Headphones, CheckCircle2, Clock, AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HandoverItem {
  id: string;
  studentName: string;
  reason: string;
  summary: string;
  status: "pending" | "in_progress" | "resolved";
  createdAt: string;
}

const INITIAL_HANDOVERS: HandoverItem[] = [
  {
    id: "ho-1",
    studentName: "Lê Thị Mai (D16CNPM)",
    reason: "Thắc mắc bảo lưu kết quả học tập kỳ 2",
    summary: "Sinh viên hỏi về thủ tục bảo lưu do hoàn cảnh gia đình. Chatbot RAG đã cung cấp quy chế nhưng sinh viên yêu cầu tư vấn trực tiếp từ Cán bộ quản lý đào tạo.",
    status: "pending",
    createdAt: "10 phút trước",
  },
  {
    id: "ho-2",
    studentName: "Nguyễn Hoàng Nam (D15DTT)",
    reason: "Đăng ký học phần ngoài chương trình",
    summary: "Sinh viên muốn đăng ký học phần bổ trợ liên ngành CNTT nhưng hệ thống tín chỉ báo trùng lịch. Cần kiểm tra mở thêm lớp học vụ.",
    status: "in_progress",
    createdAt: "45 phút trước",
  },
  {
    id: "ho-3",
    studentName: "Phạm Thúy Trang (D17QTKD)",
    reason: "Xác nhận điểm rèn luyện & miễn giảm học phí",
    summary: "Cần cán bộ kiểm tra hồ sơ chính sách sinh viên kỳ 2 năm học 2025-2026.",
    status: "resolved",
    createdAt: "Hôm qua",
  },
];

export default function StaffHandoversPage() {
  const [handovers, setHandovers] = useState<HandoverItem[]>(INITIAL_HANDOVERS);

  const handleResolve = (id: string) => {
    setHandovers((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "resolved" } : item
      )
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          Hàng đợi chuyển giao từ Chatbot AI (Handover Queue)
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Xử lý các phiên tư vấn mà Chatbot AI học vụ đề xuất chuyển tiếp cho Cán bộ học vụ EPU giải đáp trực tiếp.
        </p>
      </div>

      {/* List */}
      <div className="space-y-3">
        {handovers.map((item) => (
          <div
            key={item.id}
            className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#0D1C36] shadow-xs space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0866D9] flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.studentName}
                  </h3>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Lý do: {item.reason}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-400 font-mono">
                  {item.createdAt}
                </span>
                {item.status === "pending" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400">
                    Chờ tiếp nhận
                  </span>
                )}
                {item.status === "in_progress" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-400">
                    Đang xử lý
                  </span>
                )}
                {item.status === "resolved" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400">
                    Đã giải quyết
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 leading-relaxed">
              {item.summary}
            </p>

            {item.status !== "resolved" && (
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  size="sm"
                  onClick={() => handleResolve(item.id)}
                  className="h-8 px-3 text-xs font-semibold bg-[#0866D9] hover:bg-[#0756b8] text-white rounded-xl shadow-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  <span>Xác nhận đã hỗ trợ sinh viên</span>
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
