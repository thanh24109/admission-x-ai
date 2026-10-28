import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { documentDetailService } from "@/services/documentDetailService";
import { DocumentDetailClient } from "./DocumentDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ tab?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const doc = await documentDetailService.getDocument(id);

  return {
    title: `${doc?.filename || "Chi tiết tài liệu"} – Quản trị RAG | Trường Đại học Điện lực`,
    description:
      doc?.description ||
      "Tiến trình bóc tách dữ liệu và xem trước các chunk trích dẫn phục vụ Chatbot RAG EPU.",
  };
}

export default async function AdminDocumentDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};

  const doc = await documentDetailService.getDocument(id);

  if (!doc) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[460px] text-center p-8 bg-white dark:bg-[#0A1730] rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs">
        <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mb-4">
          <FileText className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#07164F] dark:text-white mb-2">
          Không tìm thấy tài liệu nguồn
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mb-6">
          Mã tài liệu &ldquo;{id}&rdquo; không tồn tại hoặc đã được gỡ bỏ khỏi kho tri thức RAG của Nhà trường.
        </p>
        <Link
          href="/admin/documents"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại danh sách Nguồn tri thức</span>
        </Link>
      </div>
    );
  }

  const pipeline = await documentDetailService.getPipeline(id);
  const processing = await documentDetailService.getProcessingDetails(id, doc);
  const chunks = await documentDetailService.getDocumentChunks(id, doc.filename);

  return (
    <DocumentDetailClient
      document={doc}
      pipeline={pipeline}
      initialProcessing={processing}
      initialChunks={chunks}
      initialTab={resolvedSearchParams.tab}
    />
  );
}
