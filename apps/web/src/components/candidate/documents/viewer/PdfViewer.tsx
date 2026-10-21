"use client";

import React, { useState } from "react";
import Image from "next/image";
import { AcademicDocument } from "@/types/academicDocument";
import { PdfToolbar } from "./PdfToolbar";
import { PdfThumbnailSidebar } from "./PdfThumbnailSidebar";

interface PdfViewerProps {
  document: AcademicDocument;
  initialPage?: number;
}

export function PdfViewer({ document, initialPage = 1 }: PdfViewerProps) {
  const [currentPage, setCurrentPage] = useState<number>(initialPage);
  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [showThumbnails, setShowThumbnails] = useState<boolean>(true);
  const [isNativeMode, setIsNativeMode] = useState<boolean>(false);

  const totalPages = document.pageCount || 152;
  const hasFile = Boolean(document.fileUrl || document.downloadUrl);
  const downloadTargetUrl = document.downloadUrl || document.fileUrl || "/asset/sample-academic-document.pdf";

  const handleDownload = () => {
    if (downloadTargetUrl) {
      const link = window.document.createElement("a");
      link.href = downloadTargetUrl;
      link.download = `${document.slug || document.id}.pdf`;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleToggleFitWidth = () => {
    setZoom((prev) => (prev === 100 ? 130 : 100));
  };

  // Sync when initialPage changes (e.g. from TOC click)
  React.useEffect(() => {
    if (initialPage && initialPage >= 1 && initialPage <= totalPages) {
      setCurrentPage(initialPage);
    }
  }, [initialPage, totalPages]);

  return (
    <div className="flex flex-col h-[650px] sm:h-[720px] lg:h-[760px] rounded-2xl overflow-hidden bg-[#3D4043] border border-[#2D3033] shadow-md transition-all">
      {/* 1. Dark PDF Viewer Toolbar */}
      <PdfToolbar
        currentPage={currentPage}
        totalPages={totalPages}
        zoom={zoom}
        rotation={rotation}
        showThumbnails={showThumbnails}
        isNativeMode={isNativeMode}
        hasNativeFile={hasFile}
        onPageChange={setCurrentPage}
        onZoomChange={setZoom}
        onRotate={handleRotate}
        onToggleThumbnails={() => setShowThumbnails((prev) => !prev)}
        onToggleFitWidth={handleToggleFitWidth}
        onDownload={handleDownload}
        onPrint={handlePrint}
        onToggleNativeMode={() => setIsNativeMode((prev) => !prev)}
      />

      {/* 2. Viewer Workspace (Thumbnail Sidebar + Canvas) */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Left Thumbnail Sidebar */}
        {showThumbnails && !isNativeMode && (
          <PdfThumbnailSidebar
            currentPage={currentPage}
            totalPages={totalPages}
            onSelectPage={setCurrentPage}
          />
        )}

        {/* Main Canvas Scrollable Area */}
        <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start scrollbar-thin scrollbar-thumb-[#5F6368] scrollbar-track-transparent">
          {isNativeMode && hasFile ? (
            // Native iframe PDF renderer mode
            <iframe
              src={`${downloadTargetUrl}#page=${currentPage}`}
              className="w-full h-full rounded-sm bg-white border-0 shadow-lg"
              title={document.title}
            />
          ) : (
            // High-fidelity rendered PDF page canvas
            <div
              style={{
                transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                transformOrigin: "top center",
                transition: "transform 0.15s ease-out",
              }}
              className="w-full max-w-[620px] min-h-[840px] bg-white text-[#10203D] rounded-xs shadow-2xl p-8 sm:p-14 flex flex-col justify-between select-text shrink-0 border border-slate-200"
            >
              {currentPage === 1 ? (
                // PAGE 1: EXACT MATCH TO REFERENCE SCREENSHOT
                <>
                  {/* Top University Header */}
                  <div className="flex flex-col items-center text-center space-y-2 pt-2">
                    <div className="flex items-center justify-center gap-3">
                      <div className="w-12 h-12 relative shrink-0">
                        <Image
                          src="/asset/logo-light.svg"
                          alt="EPU Logo"
                          fill
                          className="object-contain"
                          priority
                        />
                      </div>
                      <div className="text-left">
                        <h2 className="text-sm sm:text-base font-bold text-[#07164F] tracking-tight uppercase">
                          TRƯỜNG ĐẠI HỌC ĐIỆN LỰC
                        </h2>
                        <p className="text-[10px] sm:text-xs text-[#0866F5] font-semibold tracking-wider uppercase">
                          ELECTRIC POWER UNIVERSITY
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Center Regulation Title */}
                  <div className="my-auto py-12 text-center space-y-4">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#07164F] tracking-tight uppercase leading-snug">
                      QUY CHẾ ĐÀO TẠO
                      <br />
                      ĐẠI HỌC HỆ CHÍNH QUY
                    </h2>

                    <div className="w-24 h-0.5 bg-[#07164F]/30 mx-auto my-3" />

                    <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed max-w-md mx-auto italic">
                      (Ban hành kèm theo Quyết định số 1234/QĐ-ĐHĐL
                      <br />
                      ngày 15 tháng 8 năm 2023 của Hiệu trưởng
                      <br />
                      Trường Đại học Điện lực)
                    </p>
                  </div>

                  {/* Bottom Year and City */}
                  <div className="text-center pb-4 text-xs font-semibold text-[#07164F]">
                    Hà Nội, năm 2023
                  </div>
                </>
              ) : (
                // SUBSEQUENT PAGES: STRUCTURED REGULATION CONTENT
                <>
                  {/* Page Top Header */}
                  <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-2 text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#07164F]">
                      TRƯỜNG ĐẠI HỌC ĐIỆN LỰC – QUY CHẾ ĐÀO TẠO ĐẠI HỌC
                    </span>
                    <span>QĐ số: 1234/QĐ-ĐHĐL</span>
                  </div>

                  {/* Page Content based on page number */}
                  <div className="flex-1 py-6 space-y-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
                    {currentPage === 2 && (
                      <>
                        <h3 className="font-bold text-center text-[#07164F] uppercase text-sm">
                          CHƯƠNG I: NHỮNG QUY ĐỊNH CHUNG
                        </h3>
                        <div className="space-y-3">
                          <p>
                            <span className="font-bold text-[#07164F]">Điều 1. Phạm vi điều chỉnh và đối tượng áp dụng</span>
                            <br />
                            1. Quy chế này quy định về tổ chức đào tạo trình độ đại học hình thức chính quy theo hệ thống tín chỉ tại Trường Đại học Điện lực, bao gồm: chương trình đào tạo và thời gian học tập; lập kế hoạch và tổ chức giảng dạy; đánh giá kết quả học tập; xét và công nhận tốt nghiệp.
                            <br />
                            2. Quy chế này áp dụng đối với tất cả các khóa sinh viên đào tạo đại học hình thức chính quy đang theo học tại Trường Đại học Điện lực.
                          </p>
                          <p>
                            <span className="font-bold text-[#07164F]">Điều 2. Chương trình đào tạo và thời gian học tập</span>
                            <br />
                            1. Chương trình đào tạo (CTĐT) được xây dựng theo định hướng ứng dụng và nghiên cứu, thể hiện rõ mục tiêu, chuẩn đầu ra, khối lượng kiến thức tối thiểu theo từng ngành.
                            <br />
                            2. Thời gian kế hoạch hoàn thành khóa học đối với trình độ đại học hệ chuẩn là 4 năm đối với khối ngành kinh tế, quản lý và 4,5 năm đối với khối ngành kỹ thuật, công nghệ.
                          </p>
                        </div>
                      </>
                    )}

                    {currentPage === 3 && (
                      <>
                        <h3 className="font-bold text-center text-[#07164F] uppercase text-sm">
                          ĐIỀU 2 (TIẾP THEO) – THỜI GIAN ĐÀO TẠO TỐI ĐA
                        </h3>
                        <div className="space-y-3">
                          <p>
                            3. Thời gian tối đa để sinh viên hoàn thành khóa học không được vượt quá 02 lần so với thời gian thiết kế tiêu chuẩn của CTĐT (không bao gồm thời gian thực hiện nghĩa vụ quân sự theo quy định của pháp luật).
                          </p>
                          <p>
                            4. Sinh viên có thể học vượt để rút ngắn thời gian đào tạo, hoặc xin tạm dừng, bảo lưu kết quả học tập khi đáp ứng đủ các điều kiện do Nhà trường quy định.
                          </p>
                          <p className="p-3 rounded-lg bg-blue-50/60 border border-blue-100 text-[#0369A1] text-xs">
                            Lưu ý: Đơn xin bảo lưu kết quả học tập phải nộp về Phòng Quản lý Đào tạo trước khi học kỳ mới bắt đầu ít nhất 02 tuần.
                          </p>
                        </div>
                      </>
                    )}

                    {currentPage >= 4 && (
                      <>
                        <h3 className="font-bold text-center text-[#07164F] uppercase text-sm">
                          {currentPage < 8
                            ? "CHƯƠNG II: TỔ CHỨC ĐÀO TẠO & ĐĂNG KÝ HỌC PHẦN"
                            : currentPage < 12
                            ? "CHƯƠNG III: ĐÁNH GIÁ KẾT QUẢ & THANG ĐIỂM"
                            : "CHƯƠNG IV: XÉT & CÔNG NHẬN TỐT NGHIỆP"}
                        </h3>
                        <div className="space-y-3">
                          <p>
                            Nội dung chi tiết quy chế tại trang {currentPage} / {totalPages}. Toàn bộ văn bản đã được số hóa và kiểm duyệt đối chiếu theo Quyết định số 1234/QĐ-ĐHĐL của Hiệu trưởng Trường Đại học Điện lực.
                          </p>
                          <p>
                            Sinh viên có thể tải toàn bộ tệp PDF gốc để lưu trữ và đối chiếu thông tin đầy đủ nhất bằng nút &quot;Tải về tài liệu&quot; trên thanh công cụ.
                          </p>
                          <div className="pt-4 border-t border-dashed border-slate-200 text-xs text-[#64748B]">
                            Trích xuất học phần: Học phần bắt buộc, học phần tự chọn, điều kiện tiên quyết, thang điểm chữ A, B, C, D, F và quy đổi sang thang điểm 4.0.
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Page Bottom Footer */}
                  <div className="flex items-center justify-between border-t border-[#CBD5E1] pt-2 text-[11px] text-[#94A3B8]">
                    <span>Trường Đại học Điện lực (EPU)</span>
                    <span className="font-mono font-medium text-[#07164F]">
                      Trang {currentPage} / {totalPages}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
