"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, ArrowRight, ChevronRight } from "lucide-react";
import { filterLibrary, type LibraryDocument } from "@/lib/library";
import { useLibraryService } from "@/components/candidate/documents/useLibrary";

/** The five newest documents of the student library (GET /api/v1/library/documents). */
export function RecentAcademicDocumentsCard() {
  const service = useLibraryService();
  const [documents, setDocuments] = useState<LibraryDocument[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    service
      .list()
      .then((items) => {
        if (!active) return;
        setDocuments(filterLibrary(items, { query: "", categoryId: null, docType: null, sort: "newest" }));
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [service]);

  const getFileBadgeColor = (fileType: string) => {
    switch (fileType) {
      case "pdf":
        return {
          bg: "bg-red-50 dark:bg-red-950/40",
          text: "text-red-600 dark:text-red-400",
          border: "border-red-200 dark:border-red-800/40",
        };
      case "docx":
      case "doc":
        return {
          bg: "bg-blue-50 dark:bg-blue-950/40",
          text: "text-blue-600 dark:text-blue-400",
          border: "border-blue-200 dark:border-blue-800/40",
        };
      case "xlsx":
        return {
          bg: "bg-emerald-50 dark:bg-emerald-950/40",
          text: "text-emerald-600 dark:text-emerald-400",
          border: "border-emerald-200 dark:border-emerald-800/40",
        };
      default:
        return {
          bg: "bg-slate-50 dark:bg-slate-800",
          text: "text-slate-600 dark:text-slate-400",
          border: "border-slate-200 dark:border-slate-700",
        };
    }
  };

  return (
    <div className="flex flex-col justify-between h-full p-5 sm:p-6 bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm sm:text-base text-[#07164F] dark:text-white">
              Tài liệu học vụ mới cập nhật
            </h3>
          </div>
          <Link
            href="/candidate/documents"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:text-[#0756B5] transition-colors group"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Document List */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {failed && (
            <p className="py-6 text-center text-xs text-[#94A3B8]">Không tải được danh sách tài liệu.</p>
          )}
          {!failed && documents === null &&
            Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 py-3 px-1 animate-pulse">
                <div className="w-9 h-6 rounded-md bg-slate-200 dark:bg-slate-700" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-2.5 w-1/3 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          {(documents ?? []).slice(0, 5).map((doc) => {
            const badge = getFileBadgeColor(doc.fileType);
            const date = doc.postedOn ?? doc.issuedOn;

            return (
              <Link
                key={doc.id}
                href={`/candidate/documents/${doc.id}`}
                className="group flex items-center justify-between gap-3 py-3 px-1 hover:bg-[#F8FAFD] dark:hover:bg-[#122A4E]/40 rounded-xl transition-all"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {/* File Type Icon/Badge */}
                  <span
                    className={`shrink-0 uppercase px-2 py-1 rounded-md text-[10px] font-extrabold border ${badge.bg} ${badge.text} ${badge.border}`}
                  >
                    {doc.fileLabel}
                  </span>

                  {/* Title & Metadata */}
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs sm:text-sm font-semibold text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] truncate transition-colors">
                      {doc.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      <span className="truncate">{doc.categoryName}</span>
                      {date && (
                        <>
                          <span>•</span>
                          <span className="shrink-0">{date}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Open/View Icon */}
                <div className="shrink-0 p-1.5 rounded-lg text-[#94A3B8] group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] group-hover:bg-[#EBF3FE] dark:group-hover:bg-[#122A4E] transition-all">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
