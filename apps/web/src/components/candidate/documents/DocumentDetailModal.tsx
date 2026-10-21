"use client";

import React from "react";
import { AcademicDocument } from "@/types/academicDocument";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FileText, Calendar, Tag, ShieldCheck, Download, X } from "lucide-react";

interface DocumentDetailModalProps {
  document: AcademicDocument | null;
  onClose: () => void;
}

export function DocumentDetailModal({ document, onClose }: DocumentDetailModalProps) {
  if (!document) return null;

  const isPdf = document.fileType === "pdf";

  return (
    <Dialog open={Boolean(document)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl bg-white dark:bg-[#0A1730] border-[#E3ECF8] dark:border-[#1E3250] p-6 rounded-2xl">
        <DialogHeader className="space-y-2">
          {/* File badge & category tag */}
          <div className="flex items-center gap-2.5">
            {isPdf ? (
              <span className="px-2 py-0.5 rounded-md bg-[#EF4444] text-white font-bold text-[10px] uppercase">
                PDF
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-[#0866F5] text-white font-bold text-[10px] uppercase">
                DOCX
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6]">
              {document.categoryTag || document.category}
            </span>
          </div>

          <DialogTitle className="text-base sm:text-lg font-bold text-[#07164F] dark:text-white leading-snug">
            {document.title}
          </DialogTitle>

          <DialogDescription className="text-xs sm:text-[13px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed pt-1">
            {document.description}
          </DialogDescription>
        </DialogHeader>

        {/* Metadata Details */}
        <div className="grid grid-cols-2 gap-3 p-4 my-2 rounded-xl bg-[#F8FAFD] dark:bg-[#12223C] border border-[#E3ECF8] dark:border-[#1E3250] text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <FileText className="w-4 h-4 text-[#0866F5]" />
            <span>Số trang: <strong>{document.pageCount || 10} trang</strong></span>
          </div>

          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Calendar className="w-4 h-4 text-[#0866F5]" />
            <span>Hiệu lực: <strong>{document.effectiveDate || "Đang lưu hành"}</strong></span>
          </div>

          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Tag className="w-4 h-4 text-[#0866F5]" />
            <span>Danh mục: <strong>{document.category}</strong></span>
          </div>

          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Đơn vị ban hành: <strong>Phòng Đào tạo EPU</strong></span>
          </div>
        </div>

        {/* Note / Action footer */}
        <div className="flex items-center justify-between pt-2">
          <p className="text-[11px] text-[#94A3B8]">
            Văn bản số hóa chính thức phục vụ tra cứu học vụ EPU.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white transition-colors"
          >
            Đóng
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
