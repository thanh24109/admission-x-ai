"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { LibraryDetail } from "@/lib/library";
import { FileBadge } from "../LibraryBadges";

export function RelatedDocumentsCard({ document }: { document: LibraryDetail }) {
  const related = document.related.slice(0, 3);
  if (related.length === 0) return null;

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-[#07164F] dark:text-white">Tài liệu liên quan</h3>
        <Link
          href={`/candidate/documents?category=${encodeURIComponent(document.categoryId)}`}
          className="text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline"
        >
          Xem tất cả →
        </Link>
      </div>

      <div className="space-y-3">
        {related.map((item) => (
          <Link
            key={item.id}
            href={`/candidate/documents/${item.id}`}
            className="group flex items-center justify-between gap-3 p-2 -mx-2 rounded-xl hover:bg-[#F5F8FD] dark:hover:bg-[#122A4E]/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <FileBadge fileType={item.fileType} label={item.fileLabel} size="sm" />
              <div className="min-w-0">
                <h4 className="text-xs sm:text-[13px] font-bold text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] truncate transition-colors">
                  {item.title}
                </h4>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
                  <span className="font-semibold text-[#07164F] dark:text-[#E2E8F0]">{item.fileLabel}</span>
                  {item.pageCount && <span>• {item.pageCount} trang</span>}
                  {item.sizeText && <span>• {item.sizeText}</span>}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#CBD5E1] group-hover:text-[#0866F5] shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
