"use client";

import React from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";
import { getRelatedDocuments } from "@/data/academicDocumentsMock";

interface RelatedDocumentsCardProps {
  document: AcademicDocument;
}

export function RelatedDocumentsCard({ document }: RelatedDocumentsCardProps) {
  const relatedDocs = getRelatedDocuments(document, 3);

  const handleDownload = (e: React.MouseEvent, doc: AcademicDocument) => {
    e.preventDefault();
    e.stopPropagation();
    const downloadUrl = doc.downloadUrl || doc.fileUrl || "/asset/sample-academic-document.pdf";
    const link = window.document.createElement("a");
    link.href = downloadUrl;
    link.download = `${doc.slug || doc.id}.${doc.fileType}`;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
  };

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[#07164F] dark:text-white">
          Tài liệu liên quan
        </h3>

        <Link
          href={`/candidate/documents?category=${encodeURIComponent(document.category)}`}
          className="text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline"
        >
          Xem tất cả →
        </Link>
      </div>

      {/* Related Items List */}
      <div className="space-y-3">
        {relatedDocs.map((item) => {
          const isPdf = item.fileType === "pdf";
          return (
            <Link
              key={item.id}
              href={`/candidate/documents/${item.slug || item.id}`}
              className="group flex items-center justify-between gap-3 p-2 -mx-2 rounded-xl hover:bg-[#F5F8FD] dark:hover:bg-[#122A4E]/60 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* File Badge */}
                {isPdf ? (
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#EF4444] text-white font-bold text-[9px] tracking-wider uppercase shrink-0">
                    PDF
                  </div>
                ) : (
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#0866F5] text-white font-bold text-[9px] tracking-wider uppercase shrink-0">
                    DOCX
                  </div>
                )}

                {/* Title & Metadata */}
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-[13px] font-bold text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] truncate transition-colors">
                    {item.title}
                  </h4>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
                    <span className="uppercase font-semibold text-[#07164F] dark:text-[#E2E8F0]">
                      {item.fileType.toUpperCase()}
                    </span>
                    {item.pageCount && <span>• {item.pageCount} trang</span>}
                    {item.fileSize && <span>• {item.fileSize}</span>}
                  </div>
                </div>
              </div>

              {/* Download Icon Button */}
              <button
                type="button"
                onClick={(e) => handleDownload(e, item)}
                title="Tải về"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#0866F5] dark:hover:text-[#3B82F6] hover:bg-white dark:hover:bg-[#071328] transition-colors shrink-0"
              >
                <Download className="w-4 h-4" />
              </button>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
