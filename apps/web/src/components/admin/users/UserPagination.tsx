"use client";

import React from "react";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserPaginationProps {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function UserPagination({
  currentPage,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: UserPaginationProps) {
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers with ellipses
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      if (currentPage > 3) {
        pages.push("...");
      }

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) {
          pages.push(i);
        }
      }

      if (currentPage < totalPages - 2) {
        pages.push("...");
      }
      if (!pages.includes(totalPages)) {
        pages.push(totalPages);
      }
    }
    return pages;
  };

  const pageSizeOptions = [10, 20, 50, 100];

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#667DAA] dark:text-[#9CB1D3] py-2">
      {/* Left: Summary text */}
      <div>
        Hiển thị <strong className="text-[#07164F] dark:text-white">{startItem}</strong> -{" "}
        <strong className="text-[#07164F] dark:text-white">{endItem}</strong> trong{" "}
        <strong className="text-[#07164F] dark:text-white">
          {totalItems.toLocaleString("vi-VN")}
        </strong>{" "}
        người dùng
      </div>

      {/* Center: Page numbers */}
      <div className="flex items-center gap-1">
        {/* Prev button */}
        <Button
          variant="outline"
          size="icon"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-8 w-8 rounded-lg border-[#E3ECF8] dark:border-[#253B5B] hover:bg-[#F0F5FD] dark:hover:bg-[#142640] disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>

        {getPageNumbers().map((p, idx) => {
          if (p === "...") {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="w-7 text-center select-none text-[#667DAA]"
              >
                ...
              </span>
            );
          }
          const pageNum = p as number;
          const isActive = pageNum === currentPage;
          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              className={`h-8 min-w-[32px] px-2 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? "bg-[#0866F5] text-white shadow-xs"
                  : "border border-[#E3ECF8] dark:border-[#253B5B] text-[#07164F] dark:text-white hover:bg-[#F0F5FD] dark:hover:bg-[#142640]"
              }`}
            >
              {pageNum}
            </button>
          );
        })}

        {/* Next button */}
        <Button
          variant="outline"
          size="icon"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-8 w-8 rounded-lg border-[#E3ECF8] dark:border-[#253B5B] hover:bg-[#F0F5FD] dark:hover:bg-[#142640] disabled:opacity-40"
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Right: Page size selector */}
      <div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs font-medium border-[#E3ECF8] dark:border-[#253B5B] bg-white dark:bg-[#0B1930] text-[#07164F] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5"
            >
              <span>Hiển thị {pageSize} / trang</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36 text-xs">
            {pageSizeOptions.map((sz) => (
              <DropdownMenuItem
                key={sz}
                onClick={() => onPageSizeChange(sz)}
                className="cursor-pointer"
              >
                {sz} / trang
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
