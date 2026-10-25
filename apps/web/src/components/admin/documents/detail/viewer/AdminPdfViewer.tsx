"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  RotateCw,
  Search,
  BookOpen,
  FileText,
  Highlighter,
  SlidersHorizontal,
  ExternalLink,
  Info,
} from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { DocumentChunk } from "@/types/documentChunk";

interface AdminPdfViewerProps {
  document: KnowledgeDocument;
  currentPage: number;
  onPageChange: (page: number) => void;
  selectedChunk?: DocumentChunk;
  totalPages?: number;
}

export function AdminPdfViewer({
  document,
  currentPage,
  onPageChange,
  selectedChunk,
  totalPages = 28,
}: AdminPdfViewerProps) {
  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [searchInPdf, setSearchInPdf] = useState<string>("");
  const [showSearchBox, setShowSearchBox] = useState<boolean>(false);
  const [useNativeIframe, setUseNativeIframe] = useState<boolean>(false);

  const isPdf = document.fileType === "pdf";
  const downloadUrl = document.fileUrl || "/asset/sample-academic-document.pdf";

  // Handle zoom
  const handleZoomIn = () => setZoom((z) => Math.min(z + 15, 180));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 15, 70));
  const handleResetZoom = () => setZoom(100);
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  // If non-PDF (DOCX, XLSX, PPTX)
  if (!isPdf) {
    return (
      <div className="flex flex-col h-[680px] rounded-2xl overflow-hidden bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-800 p-8 items-center justify-center text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#0866F5] flex items-center justify-center">
          <FileText className="w-8 h-8" />
        </div>
        <div className="max-w-md space-y-2">
          <h3 className="font-extrabold text-base text-[#07164F] dark:text-white">
            Tài liệu định dạng {document.fileType?.toUpperCase() ?? "không xác định"}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Hệ thống hiện hỗ trợ trích xuất toàn bộ văn bản và sinh các chunk RAG cho tệp này. Để xem trước trực quan dưới dạng PDF gốc, cần thông qua dịch vụ chuyển đổi (Office-to-PDF Conversion).
          </p>
        </div>

        <a
          href={downloadUrl}
          download={document.filename}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs font-bold transition-colors shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>Tải tệp {document.fileType?.toUpperCase() ?? ""} gốc về máy</span>
        </a>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col rounded-2xl overflow-hidden border border-[#2D3033] bg-[#3D4043] shadow-md transition-all ${
        isFullscreen
          ? "fixed inset-4 z-50 h-[calc(100vh-32px)]"
          : "h-[680px] sm:h-[740px] xl:h-[780px]"
      }`}
    >
      {/* 1. PDF Toolbar */}
      <div className="h-12 bg-[#282A2C] border-b border-[#1E1F21] px-3 sm:px-4 flex items-center justify-between text-white text-xs select-none shrink-0 gap-2 overflow-x-auto">
        {/* Left: Page Navigation */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Trang trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1 font-mono text-xs">
            <input
              type="number"
              min={1}
              max={totalPages}
              value={currentPage}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (val >= 1 && val <= totalPages) onPageChange(val);
              }}
              className="w-10 h-6 bg-[#35373A] border border-[#484B4F] rounded text-center text-white focus:outline-none focus:border-[#0866F5]"
            />
            <span className="text-slate-400">/ {totalPages}</span>
          </div>

          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Trang tiếp theo"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Zoom & Rotate Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleZoomOut}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center transition-colors"
            title="Thu nhỏ"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleResetZoom}
            className="px-2 h-6 rounded bg-[#35373A] hover:bg-[#45484D] text-[11px] font-mono text-slate-200"
            title="Đặt lại 100%"
          >
            {zoom}%
          </button>

          <button
            type="button"
            onClick={handleZoomIn}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center transition-colors"
            title="Phóng to"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-slate-600 mx-1" />

          <button
            type="button"
            onClick={handleRotate}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center transition-colors"
            title="Xoay trang"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowSearchBox(!showSearchBox)}
            className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
              showSearchBox ? "bg-[#0866F5]" : "hover:bg-[#404347]"
            }`}
            title="Tìm kiếm từ khóa trong PDF"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Iframe Mode, Download & Fullscreen */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setUseNativeIframe(!useNativeIframe)}
            className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
              useNativeIframe
                ? "bg-[#0866F5] text-white"
                : "bg-[#35373A] text-slate-300 hover:bg-[#45484D]"
            }`}
            title="Bật/Tắt chế độ trình đọc native của trình duyệt"
          >
            {useNativeIframe ? "Native PDF: BẬT" : "Canvas Render"}
          </button>

          <a
            href={downloadUrl}
            download={document.filename}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center text-slate-300 transition-colors"
            title="Tải tệp PDF"
          >
            <Download className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="w-7 h-7 rounded hover:bg-[#404347] flex items-center justify-center text-slate-300 transition-colors"
            title={isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional Search Bar Popup */}
      {showSearchBox && (
        <div className="bg-[#2D3033] px-4 py-2 border-b border-[#1E1F21] flex items-center gap-2 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm từ khóa trong trang PDF..."
            value={searchInPdf}
            onChange={(e) => setSearchInPdf(e.target.value)}
            className="flex-1 bg-[#1E1F21] text-white px-2.5 py-1 rounded border border-slate-700 focus:outline-none focus:border-[#0866F5] text-xs placeholder:text-slate-500"
          />
          {searchInPdf && (
            <span className="text-[10px] text-slate-400 font-mono">
              Đang lọc theo: &ldquo;{searchInPdf}&rdquo;
            </span>
          )}
        </div>
      )}

      {/* 2. Highlight Notification Banner when Chunk is active on this page */}
      {selectedChunk && selectedChunk.pageNumber === currentPage && (
        <div className="bg-amber-500/90 text-amber-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-between shrink-0 shadow-xs backdrop-blur-xs">
          <div className="flex items-center gap-2">
            <Highlighter className="w-3.5 h-3.5" />
            <span>
              Đang đồng bộ với <strong>Chunk #{selectedChunk.chunkIndex}</strong> ({selectedChunk.sectionTitle || `Trang ${currentPage}`})
            </span>
          </div>
          <span className="text-[11px] font-mono bg-amber-600/30 px-2 py-0.5 rounded">
            {selectedChunk.tokenCount} tokens
          </span>
        </div>
      )}

      {/* 3. Canvas Viewing Area */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 flex justify-center items-start scrollbar-thin scrollbar-thumb-slate-600 scrollbar-track-transparent">
        {useNativeIframe ? (
          <iframe
            src={`${downloadUrl}#page=${currentPage}`}
            className="w-full h-full rounded-sm bg-white border-0 shadow-lg"
            title={document.filename}
          />
        ) : (
          /* High-Fidelity Rendered Page Canvas */
          <div
            style={{
              transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
              transformOrigin: "top center",
              transition: "transform 0.15s ease-out",
            }}
            className="w-full max-w-[620px] min-h-[820px] bg-white text-[#10203D] rounded shadow-2xl p-8 sm:p-12 flex flex-col justify-between select-text shrink-0 border border-slate-300 relative"
          >
            {/* Top Page Header */}
            <div>
              <div className="flex flex-col items-center text-center space-y-1.5 pb-6 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 relative shrink-0">
                    <Image
                      src="/asset/logo-dark.svg"
                      alt="EPU"
                      fill
                      className="object-contain"
                    />
                  </div>
                  <div className="text-left leading-tight">
                    <span className="text-[11px] font-bold text-slate-800 tracking-wider block uppercase">
                      BỘ CÔNG THƯƠNG
                    </span>
                    <span className="text-[12px] font-extrabold text-[#0866F5] block uppercase">
                      TRƯỜNG ĐẠI HỌC ĐIỆN LỰC
                    </span>
                  </div>
                </div>

                <div className="pt-2 text-center">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                  </h4>
                  <p className="text-[10px] text-slate-500 italic">
                    Độc lập – Tự do – Hạnh phúc
                  </p>
                </div>
              </div>

              {/* Dynamic Page Content Mock based on currentPage */}
              <div className="pt-6 space-y-4 text-xs leading-relaxed text-slate-800">
                <div className="text-center space-y-1 pb-3">
                  <span className="text-[10px] text-slate-500 font-mono">
                    Số: 284/QĐ-ĐHĐL • Hà Nội, ngày 10 tháng 03 năm 2024
                  </span>
                  <h2 className="text-sm font-extrabold uppercase text-[#0B1D49] pt-1">
                    QUY ĐỊNH MIỄN GIẢM HỌC PHÍ CHO SINH VIÊN
                  </h2>
                  <p className="text-[11px] text-slate-600 italic">
                    (Ban hành kèm theo Quyết định của Hiệu trưởng Trường Đại học Điện lực)
                  </p>
                </div>

                {currentPage === 12 ? (
                  // EXACT PAGE 12 CORRESPONDING TO CHUNK #27, #28, #29, #30
                  <div className="space-y-3.5 pt-2">
                    <h3 className="font-bold text-xs uppercase text-[#0866F5] border-b pb-1 border-blue-100">
                      Điều 8. Đối tượng được miễn 100% học phí
                    </h3>

                    <p>
                      1. Người có công với cách mạng và thân nhân của người có công với cách mạng theo quy định của Pháp lệnh Ưu đãi người có công với cách mạng.
                    </p>
                    <p>
                      2. Sinh viên khuyết tật theo quy định tại Luật Người khuyết tật và các văn bản hướng dẫn thi hành.
                    </p>
                    <p>
                      3. Sinh viên hệ cử tuyển (kể cả học sinh cử tuyển học nghề nội trú với thời gian đào tạo từ 3 tháng trở lên).
                    </p>
                    <p>
                      4. Sinh viên mồ côi cả cha lẫn mẹ không nơi nương tựa hoặc mồ côi cha hoặc mẹ nhưng người còn lại bị khuyết tật đặc biệt nặng.
                    </p>

                    {/* Highlighted section if Chunk #29 is active */}
                    <div
                      className={`p-3 rounded-lg border transition-all ${
                        selectedChunk?.chunkIndex === 29
                          ? "bg-amber-100/80 border-amber-400 text-amber-950 font-medium shadow-sm ring-2 ring-amber-300"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <strong className="block text-xs font-bold text-[#0B1D49] mb-1">
                        Khoản 6: Sinh viên thuộc hộ nghèo, cận nghèo
                      </strong>
                      <p className="text-[11px] leading-relaxed">
                        Sinh viên thuộc hộ nghèo, cận nghèo theo chuẩn nghèo đa chiều quốc gia có xác nhận của Ủy ban nhân dân cấp xã nơi thường trú. Sinh viên nộp Giấy chứng nhận hộ nghèo/cận nghèo hoặc bản sao công chứng sổ hộ nghèo định kỳ vào đầu mỗi học kỳ tại Phòng Công tác Sinh viên (Phòng 102 - Tòa nhà A1, Trường Đại học Điện lực).
                      </p>
                    </div>

                    <p>
                      7. Sinh viên là người dân tộc thiểu số rất ít người quy định tại Nghị định 57/2017/NĐ-CP ngày 09/5/2017 của Chính phủ gồm các dân tộc: Cống, Mảng, Pu Péo, Si La, Cờ Lao, Bố Y, La Ha, Ngái, Chứt, Ơ Đu, Brâu, Rơ Măm, Lô Lô, Lự, Pà Thẻn, La Hủ.
                    </p>
                  </div>
                ) : currentPage === 13 ? (
                  // PAGE 13 CORRESPONDING TO CHUNK #31, #32
                  <div className="space-y-3 pt-2">
                    <h3 className="font-bold text-xs uppercase text-[#0866F5] border-b pb-1 border-blue-100">
                      Điều 9. Đối tượng được giảm 70% học phí
                    </h3>
                    <p>
                      1. Sinh viên theo học các ngành nghệ thuật truyền thống và đặc thù trong các cơ sở giáo dục nghề nghiệp, cơ sở giáo dục đại học.
                    </p>
                    <p>
                      2. Sinh viên là người dân tộc thiểu số ở thôn/bản đặc biệt khó khăn, xã khu vực III vùng dân tộc và miền núi.
                    </p>

                    <h3 className="font-bold text-xs uppercase text-[#0866F5] border-b pb-1 border-blue-100 pt-3">
                      Điều 10. Đối tượng được giảm 50% học phí
                    </h3>
                    <p>
                      1. Sinh viên là con cán bộ, công chức, viên chức, công nhân mà cha hoặc mẹ bị tai nạn lao động hoặc mắc bệnh nghề nghiệp được hưởng trợ cấp thường xuyên.
                    </p>
                    <p>
                      2. Mức giảm được tính trực tiếp trên học phí chuẩn của các học phần sinh viên đăng ký trong chương trình đào tạo chính khóa.
                    </p>
                  </div>
                ) : (
                  // GENERIC PAGE
                  <div className="space-y-3 pt-2">
                    <p className="text-slate-600">
                      Nội dung văn bản quy chế học vụ đang được hiển thị ở <strong>Trang {currentPage}</strong> của tài liệu.
                    </p>
                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 space-y-2">
                      <p>
                        Trang này chứa các quy định chi tiết về thủ tục, hồ sơ minh chứng, trách nhiệm phối hợp giữa Phòng Đào tạo, Phòng Kế hoạch - Tài chính và các Khoa quản lý sinh viên.
                      </p>
                      <p className="text-[11px] text-slate-500 italic">
                        Mẹo: Chọn một chunk ở bảng danh sách bên phải để tự động chuyển đến đúng trang và đoạn văn bản tương ứng.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Page Footer */}
            <div className="pt-8 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Trường Đại học Điện lực — Hệ thống RAG Tri thức</span>
              <span className="font-bold text-slate-700">Trang {currentPage} / {totalPages}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
