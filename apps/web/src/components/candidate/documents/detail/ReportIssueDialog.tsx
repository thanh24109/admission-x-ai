"use client";

import React, { useState } from "react";
import { X, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";

interface ReportIssueDialogProps {
  document: AcademicDocument;
  isOpen: boolean;
  onClose: () => void;
}

const ISSUE_TYPES = [
  "Không mở được tài liệu",
  "Nội dung không chính xác",
  "Tài liệu đã lỗi thời",
  "Liên kết tải xuống bị lỗi",
  "Khác",
];

export function ReportIssueDialog({
  document,
  isOpen,
  onClose,
}: ReportIssueDialogProps) {
  const [selectedType, setSelectedType] = useState<string>(ISSUE_TYPES[0]);
  const [description, setDescription] = useState<string>("");
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError("Vui lòng nhập mô tả chi tiết vấn đề bạn gặp phải.");
      return;
    }
    setError("");
    setSubmitted(true);
    // UI-only confirmation reset after a short period
    setTimeout(() => {
      setSubmitted(false);
      setDescription("");
      onClose();
    }, 2800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-lg text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          // Demo feedback notice
          <div className="py-6 flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#07164F] dark:text-white">
              Đã ghi nhận báo cáo (UI Demo)
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-xs">
              Cảm ơn bạn đã phản hồi. Giao diện đang ở chế độ xem trước (Phase A - Frontend Only) và chưa chuyển tiếp dữ liệu đến hệ thống máy chủ.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#07164F] dark:text-white">
                  Báo cáo vấn đề tài liệu
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate max-w-[280px]">
                  {document.title}
                </p>
              </div>
            </div>

            {/* Notice */}
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-900/30 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Tính năng giao diện phục vụ kiểm thử trải nghiệm sinh viên (Phase A - Frontend).
              </span>
            </div>

            {/* Issue Type Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]">
                Loại sự cố / Vấn đề <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#CBD5E1] dark:border-[#1E3250] text-[#07164F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0866F5]"
              >
                {ISSUE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]">
                Mô tả chi tiết <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Ví dụ: Trang số 14 bị mờ, hoặc văn bản đã được thay thế bằng quyết định mới..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#CBD5E1] dark:border-[#1E3250] text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0866F5] resize-none"
              />
              {error && <p className="text-[11px] text-red-500">{error}</p>}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[#64748B] hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white shadow-xs transition-colors"
              >
                Gửi báo cáo
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
