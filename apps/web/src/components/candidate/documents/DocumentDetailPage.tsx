"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, FileText, ChevronRight, Download, CheckCircle2, ShieldCheck, Calendar, Building2 } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";
import { DocumentBreadcrumb } from "./DocumentBreadcrumb";
import { DocumentDetailHeader } from "./DocumentDetailHeader";
import { DocumentDetailTabs, DetailTabKey } from "./DocumentDetailTabs";
import { DocumentViewer } from "./viewer/DocumentViewer";
import { DocumentActionCard } from "./detail/DocumentActionCard";
import { DocumentMetadataCard } from "./detail/DocumentMetadataCard";
import { DocumentKeywordsCard } from "./detail/DocumentKeywordsCard";
import { RelatedDocumentsCard } from "./detail/RelatedDocumentsCard";
import { getRelatedDocuments } from "@/data/academicDocumentsMock";

interface DocumentDetailPageProps {
  document: AcademicDocument | undefined;
}

export function DocumentDetailPage({ document }: DocumentDetailPageProps) {
  const [activeTab, setActiveTab] = useState<DetailTabKey>("viewer");
  const [viewerTargetPage, setViewerTargetPage] = useState<number>(1);

  // If document not found, render friendly Not Found state
  if (!document) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] text-center p-8 bg-white dark:bg-[#0A1730] rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs">
        <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mb-4">
          <FileText className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#07164F] dark:text-white mb-2">
          Không tìm thấy tài liệu học vụ
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mb-6">
          Mã tài liệu không tồn tại hoặc đã được cập nhật thay thế trong hệ thống quản lý văn bản của Nhà trường.
        </p>
        <Link
          href="/candidate/documents"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại Thư viện tài liệu</span>
        </Link>
      </div>
    );
  }

  const handleTocClick = (page: number) => {
    setViewerTargetPage(page);
    setActiveTab("viewer");
  };

  const relatedList = getRelatedDocuments(document, 6);

  return (
    <div className="space-y-6">
      {/* 1. Breadcrumb Navigation */}
      <DocumentBreadcrumb document={document} />

      {/* 2. Document Title Header */}
      <DocumentDetailHeader document={document} />

      {/* 3. Document Tabs */}
      <DocumentDetailTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        hasToc={Boolean(document.tableOfContents && document.tableOfContents.length > 0)}
      />

      {/* 4. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ======================================================== */}
        {/* LEFT COLUMN: Main Viewer or Active Tab Content (~70%)    */}
        {/* ======================================================== */}
        <div className="lg:col-span-8 space-y-6">
          {/* TAB 1: XEM TÀI LIỆU (PDF Viewer) */}
          {activeTab === "viewer" && (
            <div className="animate-in fade-in duration-150">
              <DocumentViewer
                document={document}
                targetPage={viewerTargetPage}
              />
            </div>
          )}

          {/* TAB 2: THÔNG TIN CHI TIẾT */}
          {activeTab === "info" && (
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-6 animate-in fade-in duration-150">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#07164F] dark:text-white mb-2">
                  Tóm tắt & Phạm vi áp dụng
                </h3>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {document.description}
                </p>
              </div>

              {/* Legal & Issuing Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E3ECF8] dark:border-[#1E3250] text-xs sm:text-sm">
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#E2E8F0] dark:border-[#1E3250]">
                  <Building2 className="w-5 h-5 text-[#0866F5] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#07164F] dark:text-white block">
                      Cơ quan ban hành
                    </span>
                    <span className="text-[#64748B] dark:text-[#94A3B8]">
                      {document.issuingAuthority || "Trường Đại học Điện lực (EPU)"}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#E2E8F0] dark:border-[#1E3250]">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#07164F] dark:text-white block">
                      Tình trạng hiệu lực
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {document.effectiveDescription || "Đang có hiệu lực áp dụng"}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#E2E8F0] dark:border-[#1E3250]">
                  <Calendar className="w-5 h-5 text-[#0866F5] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#07164F] dark:text-white block">
                      Ngày ký quyết định
                    </span>
                    <span className="text-[#64748B] dark:text-[#94A3B8]">
                      {document.issuedAt || document.effectiveDate || "15/08/2023"}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#E2E8F0] dark:border-[#1E3250]">
                  <CheckCircle2 className="w-5 h-5 text-[#0866F5] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#07164F] dark:text-white block">
                      Số hiệu văn bản
                    </span>
                    <span className="font-mono text-[#64748B] dark:text-[#94A3B8]">
                      {document.documentNumber || "1234/QĐ-ĐHĐL"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Detailed Guidelines */}
              <div className="pt-4 border-t border-[#E3ECF8] dark:border-[#1E3250] space-y-3">
                <h4 className="text-sm font-bold text-[#07164F] dark:text-white">
                  Đối tượng áp dụng chính thức
                </h4>
                <ul className="list-disc list-inside space-y-1.5 text-xs sm:text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  <li>Toàn thể sinh viên hệ đào tạo đại học chính quy các khoá đang học tập tại trường.</li>
                  <li>Các đơn vị đào tạo, Khoa chuyên môn, Phòng Quản lý Đào tạo và Phòng Công tác Sinh viên.</li>
                  <li>Giảng viên cố vấn học tập, cán bộ quản lý học phần và hội đồng xét tốt nghiệp.</li>
                </ul>
              </div>
            </div>
          )}

          {/* TAB 3: MỤC LỤC TÀI LIỆU */}
          {activeTab === "toc" && (
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-[#E3ECF8] dark:border-[#1E3250]">
                <h3 className="text-base font-bold text-[#07164F] dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#0866F5]" />
                  <span>Mục lục nội dung văn bản</span>
                </h3>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Bấm vào mục để chuyển đến trang xem
                </span>
              </div>

              {document.tableOfContents && document.tableOfContents.length > 0 ? (
                <div className="space-y-1.5">
                  {document.tableOfContents.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTocClick(item.page)}
                      className={`w-full flex items-center justify-between py-2.5 px-3.5 rounded-xl hover:bg-[#F5F8FD] dark:hover:bg-[#122A4E] text-left transition-colors group ${
                        item.level === 2 ? "pl-8 text-xs text-[#64748B]" : "text-xs sm:text-sm font-semibold text-[#07164F] dark:text-white"
                      }`}
                    >
                      <span className="group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] transition-colors truncate max-w-md">
                        {item.title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                          Trang {item.page}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] group-hover:text-[#0866F5] transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-[#94A3B8]">
                  Tài liệu này chưa có dữ liệu mục lục số hóa chi tiết.
                </div>
              )}
            </div>
          )}

          {/* TAB 4: TÀI LIỆU LIÊN QUAN */}
          {activeTab === "related" && (
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4 animate-in fade-in duration-150">
              <h3 className="text-base font-bold text-[#07164F] dark:text-white mb-4">
                Danh sách văn bản & quy định liên quan
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {relatedList.map((relDoc) => (
                  <Link
                    key={relDoc.id}
                    href={`/candidate/documents/${relDoc.slug || relDoc.id}`}
                    className="p-4 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] hover:border-[#0866F5]/50 hover:shadow-xs transition-all flex flex-col justify-between group bg-[#F8FAFC]/50 dark:bg-[#071328]/50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white ${
                            relDoc.fileType === "pdf" ? "bg-[#EF4444]" : "bg-[#0866F5]"
                          }`}
                        >
                          {relDoc.fileType.toUpperCase()}
                        </span>
                        <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                          {relDoc.pageCount} trang
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] line-clamp-2 transition-colors">
                        {relDoc.title}
                      </h4>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2 mt-1.5 leading-relaxed">
                        {relDoc.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-3 border-t border-[#E2E8F0] dark:border-[#1E3250] flex items-center justify-between text-xs text-[#0866F5] dark:text-[#3B82F6] font-medium">
                      <span>Xem chi tiết văn bản</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: Four Cards matching screenshot (~30%)     */}
        {/* ======================================================== */}
        <div className="lg:col-span-4 space-y-5">
          {/* 1. Document Action Card */}
          <DocumentActionCard document={document} />

          {/* 2. Document Metadata Card */}
          <DocumentMetadataCard document={document} />

          {/* 3. Keywords Card */}
          <DocumentKeywordsCard document={document} />

          {/* 4. Related Documents Card */}
          <RelatedDocumentsCard document={document} />
        </div>
      </div>
    </div>
  );
}
