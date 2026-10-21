"use client";

import React from "react";
import Link from "next/link";
import { AcademicDocument } from "@/types/academicDocument";

interface DocumentKeywordsCardProps {
  document: AcademicDocument;
}

const DEFAULT_KEYWORDS = [
  "quy chế đào tạo",
  "đăng ký học phần",
  "điểm số",
  "xét tốt nghiệp",
  "hệ chính quy",
  "chuyển ngành",
];

export function DocumentKeywordsCard({ document }: DocumentKeywordsCardProps) {
  const keywords =
    document.keywords && document.keywords.length > 0
      ? document.keywords
      : DEFAULT_KEYWORDS;

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-3.5">
      <h3 className="text-base font-bold text-[#07164F] dark:text-white">
        Từ khóa
      </h3>

      <div className="flex flex-wrap gap-2">
        {keywords.map((kw) => (
          <Link
            key={kw}
            href={`/candidate/documents?search=${encodeURIComponent(kw)}`}
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] hover:bg-[#D8E8FD] dark:hover:bg-[#1A3866] transition-colors select-none"
          >
            {kw}
          </Link>
        ))}
      </div>
    </div>
  );
}
