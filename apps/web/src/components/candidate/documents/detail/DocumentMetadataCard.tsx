"use client";

import React from "react";
import { Eye, Download } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";

interface DocumentMetadataCardProps {
  document: AcademicDocument;
}

export function DocumentMetadataCard({ document }: DocumentMetadataCardProps) {
  const categoryTag = document.categoryTag || document.category;
  const authority = document.issuingAuthority || "Trường Đại học Điện lực";
  const docNumber = document.documentNumber || "1234/QĐ-ĐHĐL";
  const issuedDate = document.issuedAt || document.effectiveDate || "15/08/2023";
  const effective = document.effectiveDescription || "Từ năm học 2023 – nay";
  const version = document.version || "1.0";
  const language = document.language || "Tiếng Việt";
  const viewCount = document.viewCount || 1249;
  const downloadCount = document.downloadCount || 386;

  // Format number in Vietnamese locale (1.249)
  const formatNumber = (num: number) => num.toLocaleString("vi-VN");

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-3.5">
      <h3 className="text-base font-bold text-[#07164F] dark:text-white">
        Thông tin tài liệu
      </h3>

      <div className="space-y-3 text-xs sm:text-[13px]">
        {/* Loại tài liệu */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Loại tài liệu</span>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] truncate text-right">
            {categoryTag}
          </span>
        </div>

        {/* Cơ quan ban hành */}
        <div className="flex items-start justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Cơ quan ban hành</span>
          <span className="font-medium text-[#07164F] dark:text-[#E2E8F0] text-right">
            {authority}
          </span>
        </div>

        {/* Số hiệu */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Số hiệu</span>
          <span className="font-mono font-medium text-[#07164F] dark:text-[#E2E8F0] text-right">
            {docNumber}
          </span>
        </div>

        {/* Ngày ban hành */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Ngày ban hành</span>
          <span className="font-medium text-[#07164F] dark:text-[#E2E8F0] text-right">
            {issuedDate}
          </span>
        </div>

        {/* Hiệu lực áp dụng */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Hiệu lực áp dụng</span>
          <span className="font-medium text-[#07164F] dark:text-[#E2E8F0] text-right">
            {effective}
          </span>
        </div>

        {/* Phiên bản */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Phiên bản</span>
          <span className="font-medium text-[#07164F] dark:text-[#E2E8F0] text-right">
            {version}
          </span>
        </div>

        {/* Ngôn ngữ */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Ngôn ngữ</span>
          <span className="font-medium text-[#07164F] dark:text-[#E2E8F0] text-right">
            {language}
          </span>
        </div>

        {/* Lượt xem */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Lượt xem</span>
          <div className="flex items-center gap-1.5 font-medium text-[#07164F] dark:text-[#E2E8F0]">
            <Eye className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />
            <span>{formatNumber(viewCount)} lượt</span>
          </div>
        </div>

        {/* Lượt tải */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Lượt tải</span>
          <div className="flex items-center gap-1.5 font-medium text-[#07164F] dark:text-[#E2E8F0]">
            <Download className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />
            <span>{formatNumber(downloadCount)} lượt</span>
          </div>
        </div>
      </div>
    </div>
  );
}
