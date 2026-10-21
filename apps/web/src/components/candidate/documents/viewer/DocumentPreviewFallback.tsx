"use client";

import React from "react";
import { FileText, Download, ExternalLink, AlertCircle } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";

interface DocumentPreviewFallbackProps {
  document: AcademicDocument;
}

export function DocumentPreviewFallback({
  document,
}: DocumentPreviewFallbackProps) {
  const isDocx = document.fileType === "docx";
  const downloadUrl = document.downloadUrl || document.fileUrl || "/asset/sample-academic-document.pdf";

  const handleDownload = () => {
    if (downloadUrl) {
      window.open(downloadUrl, "_blank");
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[500px] p-8 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] text-center shadow-xs">
      {/* Icon Badge */}
      <div className="w-16 h-16 rounded-2xl bg-[#0866F5]/10 text-[#0866F5] dark:text-[#3B82F6] flex items-center justify-center mb-4">
        <FileText className="w-8 h-8" />
      </div>

      {/* Title */}
      <h3 className="text-lg font-bold text-[#07164F] dark:text-white mb-2 max-w-md">
        {document.title}
      </h3>

      {/* Format Info */}
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] text-xs font-semibold uppercase tracking-wider mb-4">
        <span>Tệp văn bản {document.fileType.toUpperCase()}</span>
        {document.pageCount && <span>• {document.pageCount} trang</span>}
        {document.fileSize && <span>• {document.fileSize}</span>}
      </div>

      {/* Description / Instruction */}
      <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-lg mb-6 leading-relaxed">
        {isDocx
          ? "Định dạng Microsoft Word (.docx) được khuyến nghị tải về máy tính hoặc mở trong phần mềm xử lý văn bản để xem đầy đủ định dạng và chỉnh sửa biểu mẫu."
          : "Tài liệu này không hỗ trợ xem trực tiếp trên trình duyệt hoặc đang được cập nhật."}
      </p>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-sm font-medium shadow-xs transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Tải tệp {document.fileType.toUpperCase()} về máy</span>
        </button>

        {downloadUrl && (
          <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#1E3250] hover:bg-[#F8FAFC] dark:hover:bg-[#122A4E] text-[#07164F] dark:text-white text-sm font-medium transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Mở liên kết tệp</span>
          </a>
        )}
      </div>

      <div className="mt-8 flex items-center gap-1.5 text-xs text-[#94A3B8]">
        <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
        <span>Tài liệu học vụ lưu hành nội bộ sinh viên Trường Đại học Điện lực</span>
      </div>
    </div>
  );
}
