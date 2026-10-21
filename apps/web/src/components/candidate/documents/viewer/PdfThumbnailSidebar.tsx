"use client";

import React from "react";
import Image from "next/image";

interface PdfThumbnailSidebarProps {
  currentPage: number;
  totalPages: number;
  onSelectPage: (page: number) => void;
}

export function PdfThumbnailSidebar({
  currentPage,
  totalPages,
  onSelectPage,
}: PdfThumbnailSidebarProps) {
  // Generate first 10-15 thumbnails or totalPages
  const displayPages = Array.from(
    { length: Math.min(totalPages, 15) },
    (_, i) => i + 1
  );

  return (
    <aside
      aria-label="Danh sách trang PDF thu nhỏ"
      className="w-32 sm:w-36 bg-[#26282B] border-r border-[#1C1E21] h-full overflow-y-auto p-3 flex flex-col gap-4 shrink-0 select-none scrollbar-thin scrollbar-thumb-[#4A4D52]"
    >
      {displayPages.map((pageNum) => {
        const isSelected = pageNum === currentPage;

        return (
          <div
            key={pageNum}
            onClick={() => onSelectPage(pageNum)}
            className="flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            {/* Thumbnail Canvas Box */}
            <div
              className={`relative w-24 h-32 sm:w-26 sm:h-34 rounded-xs bg-white shadow-sm flex flex-col overflow-hidden transition-all duration-150 p-1.5 ${
                isSelected
                  ? "ring-2 ring-[#0866F5] ring-offset-2 ring-offset-[#26282B] shadow-md"
                  : "group-hover:ring-1 group-hover:ring-[#5F6368] opacity-80 group-hover:opacity-100"
              }`}
            >
              {pageNum === 1 ? (
                // Page 1 Thumbnail: EPU Cover Page
                <div className="flex flex-col items-center justify-between h-full text-[4px] leading-tight text-center text-[#1E293B]">
                  <div className="flex flex-col items-center gap-0.5 pt-1">
                    <div className="w-3 h-3 relative">
                      <Image
                        src="/asset/logo-light.svg"
                        alt="EPU Logo"
                        fill
                        className="object-contain"
                      />
                    </div>
                    <span className="font-bold tracking-tight text-[3.5px]">
                      ĐẠI HỌC ĐIỆN LỰC
                    </span>
                  </div>

                  <div className="my-auto py-1">
                    <div className="font-extrabold text-[5px] text-[#07164F] uppercase tracking-tighter">
                      QUY CHẾ ĐÀO TẠO
                    </div>
                    <div className="text-[3.5px] font-semibold text-[#07164F]">
                      HỆ CHÍNH QUY
                    </div>
                    <div className="w-10 h-px bg-[#CBD5E1] mx-auto my-0.5" />
                    <div className="text-[2.5px] text-[#64748B]">
                      QĐ 1234/QĐ-ĐHĐL
                    </div>
                  </div>

                  <div className="text-[3px] text-[#94A3B8] pb-0.5">
                    Hà Nội, 2023
                  </div>
                </div>
              ) : (
                // Subsequent pages: Regulation articles preview
                <div className="flex flex-col h-full text-[4px] text-[#475569] p-1 gap-1">
                  <div className="flex justify-between items-center border-b border-[#E2E8F0] pb-0.5">
                    <span className="font-semibold text-[3.5px] text-[#07164F]">
                      EPU - ĐÀO TẠO
                    </span>
                    <span className="text-[3px] text-[#94A3B8]">Trang {pageNum}</span>
                  </div>
                  <div className="space-y-0.5 mt-0.5">
                    <div className="w-12 h-1 bg-[#CBD5E1] rounded-xs" />
                    <div className="w-16 h-0.5 bg-[#E2E8F0] rounded-xs" />
                    <div className="w-14 h-0.5 bg-[#E2E8F0] rounded-xs" />
                    <div className="w-15 h-0.5 bg-[#E2E8F0] rounded-xs" />
                    <div className="w-10 h-0.5 bg-[#E2E8F0] rounded-xs" />
                  </div>
                  <div className="space-y-0.5 mt-1">
                    <div className="w-11 h-1 bg-[#CBD5E1] rounded-xs" />
                    <div className="w-16 h-0.5 bg-[#E2E8F0] rounded-xs" />
                    <div className="w-13 h-0.5 bg-[#E2E8F0] rounded-xs" />
                    <div className="w-15 h-0.5 bg-[#E2E8F0] rounded-xs" />
                  </div>
                </div>
              )}
            </div>

            {/* Page Number Label */}
            <span
              className={`text-[11px] font-medium ${
                isSelected
                  ? "text-white font-bold"
                  : "text-[#9AA0A6] group-hover:text-[#E8EAED]"
              }`}
            >
              {pageNum}
            </span>
          </div>
        );
      })}

      {totalPages > 15 && (
        <div className="text-center py-2 text-[10px] text-[#80868B]">
          + {totalPages - 15} trang khác
        </div>
      )}
    </aside>
  );
}
