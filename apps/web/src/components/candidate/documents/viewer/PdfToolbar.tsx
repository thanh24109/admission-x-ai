"use client";

import React, { useState } from "react";
import {
  PanelLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Maximize2,
  RotateCw,
  Download,
  Printer,
  MoreVertical,
  ExternalLink,
  FileCode,
} from "lucide-react";

interface PdfToolbarProps {
  currentPage: number;
  totalPages: number;
  zoom: number;
  rotation: number;
  showThumbnails: boolean;
  isNativeMode: boolean;
  hasNativeFile: boolean;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
  onRotate: () => void;
  onToggleThumbnails: () => void;
  onToggleFitWidth: () => void;
  onDownload: () => void;
  onPrint: () => void;
  onToggleNativeMode: () => void;
}

export function PdfToolbar({
  currentPage,
  totalPages,
  zoom,
  rotation,
  showThumbnails,
  isNativeMode,
  hasNativeFile,
  onPageChange,
  onZoomChange,
  onRotate,
  onToggleThumbnails,
  onToggleFitWidth,
  onDownload,
  onPrint,
  onToggleNativeMode,
}: PdfToolbarProps) {
  const [pageInput, setPageInput] = useState<string>(String(currentPage));
  const [showMenu, setShowMenu] = useState(false);

  // Sync pageInput with currentPage
  React.useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  const handlePageInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pageNum = parseInt(pageInput, 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
      onPageChange(pageNum);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const handleZoomIn = () => {
    onZoomChange(Math.min(zoom + 15, 200));
  };

  const handleZoomOut = () => {
    onZoomChange(Math.max(zoom - 15, 50));
  };

  return (
    <div className="relative flex items-center justify-between px-3 py-2 bg-[#323639] text-[#E8EAED] border-b border-[#202124] select-none text-xs sm:text-[13px] z-20">
      {/* Left: Sidebar Toggle */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onToggleThumbnails}
          title={showThumbnails ? "Ẩn danh sách trang" : "Hiện danh sách trang"}
          className={`p-1.5 rounded-md hover:bg-[#4a4d52] transition-colors ${
            showThumbnails ? "bg-[#4a4d52] text-white" : "text-[#BCC1C8]"
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Center: Page Navigation + Zoom + Fit + Rotate */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Page navigation */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
            disabled={currentPage <= 1}
            title="Trang trước"
            className="p-1 rounded hover:bg-[#4a4d52] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <form onSubmit={handlePageInputSubmit} className="flex items-center">
            <input
              type="text"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const pageNum = parseInt(pageInput, 10);
                if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
                  onPageChange(pageNum);
                } else {
                  setPageInput(String(currentPage));
                }
              }}
              className="w-9 h-6 text-center bg-[#202124] text-white border border-[#5F6368] rounded px-1 text-xs focus:outline-none focus:border-[#0866F5]"
            />
          </form>

          <span className="text-[#9AA0A6] text-xs">/ {totalPages}</span>

          <button
            type="button"
            onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
            disabled={currentPage >= totalPages}
            title="Trang sau"
            className="p-1 rounded hover:bg-[#4a4d52] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Divider */}
        <div className="h-4 w-px bg-[#5F6368] hidden sm:block" />

        {/* Zoom controls */}
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= 50}
            title="Thu nhỏ"
            className="p-1 rounded hover:bg-[#4a4d52] disabled:opacity-30 transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>

          <span className="min-w-[42px] text-center text-xs font-mono text-[#E8EAED]">
            {zoom}%
          </span>

          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= 200}
            title="Phóng to"
            className="p-1 rounded hover:bg-[#4a4d52] disabled:opacity-30 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Divider */}
        <div className="h-4 w-px bg-[#5F6368] hidden md:block" />

        {/* Fit to width */}
        <button
          type="button"
          onClick={onToggleFitWidth}
          title="Vừa chiều rộng trang"
          className="hidden md:flex p-1.5 rounded hover:bg-[#4a4d52] text-[#BCC1C8] hover:text-white transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Rotate clockwise */}
        <button
          type="button"
          onClick={onRotate}
          title={`Xoay 90° (Hiện tại ${rotation}°)`}
          className="hidden md:flex p-1.5 rounded hover:bg-[#4a4d52] text-[#BCC1C8] hover:text-white transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Right: Actions (Download, Print, Menu) */}
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onDownload}
          title="Tải về tài liệu"
          className="p-1.5 rounded hover:bg-[#4a4d52] text-[#BCC1C8] hover:text-white transition-colors"
        >
          <Download className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPrint}
          title="In tài liệu"
          className="p-1.5 rounded hover:bg-[#4a4d52] text-[#BCC1C8] hover:text-white transition-colors"
        >
          <Printer className="w-4 h-4" />
        </button>

        {/* More options menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowMenu((prev) => !prev)}
            title="Tùy chọn khác"
            className="p-1.5 rounded hover:bg-[#4a4d52] text-[#BCC1C8] hover:text-white transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMenu && (
            <div
              className="absolute right-0 top-full mt-1.5 w-52 bg-[#282B30] text-[#E8EAED] border border-[#3E4249] rounded-lg shadow-xl py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
              onMouseLeave={() => setShowMenu(false)}
            >
              {hasNativeFile && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onToggleNativeMode();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#383C43] flex items-center gap-2 transition-colors"
                >
                  <FileCode className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>{isNativeMode ? "Chuyển chế độ xem mô phỏng" : "Mở chế độ đọc trình duyệt (iframe)"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onRotate();
                }}
                className="w-full px-3 py-2 text-left hover:bg-[#383C43] flex items-center gap-2 transition-colors sm:hidden"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Xoay 90° ({rotation}°)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  window.open("/asset/sample-academic-document.pdf", "_blank");
                }}
                className="w-full px-3 py-2 text-left hover:bg-[#383C43] flex items-center gap-2 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở trong tab mới</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
