"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import type { LibraryDetail } from "@/lib/library";
import { ValidityBadge } from "../LibraryBadges";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">{label}</span>
      <span className="font-medium text-[#07164F] dark:text-[#E2E8F0] text-right min-w-0">{children}</span>
    </div>
  );
}

export function DocumentMetadataCard({ document }: { document: LibraryDetail }) {
  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-3.5">
      <h3 className="text-base font-bold text-[#07164F] dark:text-white">Thông tin tài liệu</h3>
      <div className="space-y-3 text-xs sm:text-[13px]">
        <Row label="Danh mục">
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6]">
            {document.categoryName}
          </span>
        </Row>
        {document.docTypeLabel && <Row label="Loại văn bản">{document.docTypeLabel}</Row>}
        <Row label="Đơn vị ban hành">Trường Đại học Điện lực</Row>
        {document.issuingNumber && (
          <Row label="Số hiệu">
            <span className="font-mono">{document.issuingNumber}</span>
          </Row>
        )}
        {document.issuedOn && <Row label="Ngày ban hành">{document.issuedOn}</Row>}
        {document.postedOn && <Row label="Ngày đăng">{document.postedOn}</Row>}
        <Row label="Hiệu lực">
          <ValidityBadge validity={document.validity} />
        </Row>
        {document.cohortText && <Row label="Áp dụng cho">{document.cohortText}</Row>}
        {document.sourceUrl && (
          <Row label="Nguồn">
            <a
              href={document.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0866F5] dark:text-[#3B82F6] hover:underline"
            >
              Bài đăng gốc
              <ExternalLink className="w-3 h-3" />
            </a>
          </Row>
        )}
      </div>
    </div>
  );
}
