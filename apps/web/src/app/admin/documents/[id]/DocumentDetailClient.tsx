"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText, CheckCircle2, AlertTriangle, AlertCircle } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { KNOWLEDGE_CATEGORIES, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { DocumentProcessingDetails } from "@/types/documentProcessing";
import { DocumentChunk } from "@/types/documentChunk";
import { DocumentDetailHeader } from "@/components/admin/documents/detail/DocumentDetailHeader";
import {
  DocumentDetailTabs,
  DocumentDetailTabKey,
} from "@/components/admin/documents/detail/DocumentDetailTabs";
import { DocumentProcessingView } from "@/components/admin/documents/detail/processing/DocumentProcessingView";
import { DocumentCitationViewer } from "@/components/admin/documents/detail/viewer/DocumentCitationViewer";
import { DocumentOverviewTab } from "@/components/admin/documents/detail/DocumentOverviewTab";
import { DocumentExtractedTab } from "@/components/admin/documents/detail/DocumentExtractedTab";
import { DocumentLogsTab } from "@/components/admin/documents/detail/DocumentLogsTab";
import { DocumentConfigTab } from "@/components/admin/documents/detail/DocumentConfigTab";
import { EditDocumentDialog } from "@/components/admin/knowledge/EditDocumentDialog";
import { documentDetailService } from "@/services/documentDetailService";

interface DocumentDetailClientProps {
  document: KnowledgeDocument;
  initialProcessing: DocumentProcessingDetails;
  initialChunks: DocumentChunk[];
  initialTab?: string;
}

const VALID_TABS: DocumentDetailTabKey[] = [
  "overview",
  "processing",
  "extracted",
  "chunks",
  "citations",
  "logs",
  "config",
];

export function DocumentDetailClient({
  document: initialDoc,
  initialProcessing,
  initialChunks,
  initialTab,
}: DocumentDetailClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [document, setDocument] = useState<KnowledgeDocument>(initialDoc);
  const [processing, setProcessing] = useState<DocumentProcessingDetails>(initialProcessing);
  const [chunks, setChunks] = useState<DocumentChunk[]>(initialChunks);

  // Determine active tab from URL query params or fallback
  const queryTab = searchParams.get("tab") as DocumentDetailTabKey | null;

  const defaultTab: DocumentDetailTabKey =
    initialTab && VALID_TABS.includes(initialTab as DocumentDetailTabKey)
      ? (initialTab as DocumentDetailTabKey)
      : document.status === "processing"
      ? "processing"
      : "processing";

  const [activeTab, setActiveTab] = useState<DocumentDetailTabKey>(
    queryTab && VALID_TABS.includes(queryTab) ? queryTab : defaultTab
  );

  // Sync state if queryTab changes from back/forward navigation
  useEffect(() => {
    if (queryTab && VALID_TABS.includes(queryTab) && queryTab !== activeTab) {
      setActiveTab(queryTab);
    }
  }, [queryTab, activeTab]);

  // Handle Tab Change with shallow URL query parameter update
  const handleTabChange = (tab: string) => {
    const validTab = tab as DocumentDetailTabKey;
    setActiveTab(validTab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", validTab);
    router.replace(`/admin/documents/${document.id}?${params.toString()}`, {
      scroll: false,
    });
  };

  // State for dialogs
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "warning" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "warning" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Reprocess action
  const handleReprocess = async () => {
    setIsReprocessing(true);
    showToast("Đang kích hoạt lại quy trình trích xuất và embedding...", "warning");

    try {
      const res = await documentDetailService.retryProcessing(document.id);
      setIsReprocessing(false);
      showToast(res.message, "success");

      // Update processing status to running
      setProcessing((prev) => ({
        ...prev,
        status: "running",
        progressPercent: 12,
        currentStageIndex: 1,
        currentStageName: "Tải file và xác thực",
      }));
    } catch {
      setIsReprocessing(false);
      showToast("Không thể gửi yêu cầu xử lý lại. Vui lòng thử lại sau.", "error");
    }
  };

  // Save metadata edit
  const handleSaveEdit = async (
    id: string,
    updatedData: {
      title: string;
      description: string;
      categoryId: string;
      keywords: string[];
    }
  ) => {
    setDocument((prev) => ({
      ...prev,
      title: updatedData.title,
      description: updatedData.description,
      keywords: updatedData.keywords,
    }));
    showToast(`Đã cập nhật thông tin tài liệu "${updatedData.title}" thành công!`);
  };

  // Confirm Delete
  const handleConfirmDelete = () => {
    setIsDeleteDialogOpen(false);
    showToast(`Đã xóa tài liệu "${getDocumentTitle(document)}". Đang quay lại danh sách...`, "success");
    setTimeout(() => {
      router.push("/admin/documents");
    }, 1200);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2.5 animate-in slide-in-from-bottom duration-200 ${
            toastMessage.type === "success"
              ? "bg-emerald-900/90 text-white border-emerald-700"
              : toastMessage.type === "warning"
              ? "bg-amber-900/90 text-white border-amber-700"
              : "bg-rose-900/90 text-white border-rose-700"
          }`}
        >
          {toastMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* 1. SHARED HEADER (Breadcrumb + Hero + Actions) */}
      <DocumentDetailHeader
        document={document}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onReprocess={handleReprocess}
        onDeleteClick={() => setIsDeleteDialogOpen(true)}
        onEditClick={() => setIsEditDialogOpen(true)}
        isReprocessing={isReprocessing}
      />

      {/* 2. SHARED TAB NAVIGATION BAR */}
      <DocumentDetailTabs
        activeTab={activeTab}
        onTabChange={handleTabChange}
        chunkCount={chunks.length}
        logCount={processing.logs.length}
        isProcessing={processing.status === "running"}
      />

      {/* 3. DYNAMIC TAB CONTENT */}
      <div>
        {activeTab === "overview" && (
          <div className="animate-in fade-in duration-150">
            <DocumentOverviewTab
              document={document}
              processing={processing}
              onNavigateTab={handleTabChange}
            />
          </div>
        )}

        {/* UI 5: TIẾN TRÌNH XỬ LÝ RAG */}
        {activeTab === "processing" && (
          <div className="animate-in fade-in duration-150">
            <DocumentProcessingView
              processing={processing}
              onReprocess={handleReprocess}
              onViewAllLogs={() => handleTabChange("logs")}
              isReprocessing={isReprocessing}
            />
          </div>
        )}

        {/* UI 6: XEM TÀI LIỆU VÀ CÁC CHUNK & TRÍCH DẪN */}
        {(activeTab === "chunks" || activeTab === "citations") && (
          <div className="animate-in fade-in duration-150">
            <DocumentCitationViewer
              document={document}
              chunks={chunks}
              initialPage={12}
            />
          </div>
        )}

        {activeTab === "extracted" && (
          <div className="animate-in fade-in duration-150">
            <DocumentExtractedTab documentTitle={getDocumentTitle(document)} />
          </div>
        )}

        {activeTab === "logs" && (
          <div className="animate-in fade-in duration-150">
            <DocumentLogsTab logs={processing.logs} />
          </div>
        )}

        {activeTab === "config" && (
          <div className="animate-in fade-in duration-150">
            <DocumentConfigTab metadata={processing.metadata} />
          </div>
        )}
      </div>

      {/* Edit Metadata Dialog */}
      <EditDocumentDialog
        isOpen={isEditDialogOpen}
        document={document}
        categories={KNOWLEDGE_CATEGORIES}
        onClose={() => setIsEditDialogOpen(false)}
        onSave={handleSaveEdit}
      />

      {/* Delete Confirmation Modal */}
      {isDeleteDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-[#0A1730] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-[#07164F] dark:text-white">
                  Xác nhận xóa tài liệu
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  Thao tác này sẽ gỡ bỏ tài liệu khỏi kho tri thức RAG
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Bạn có chắc chắn muốn xóa tài liệu{" "}
              <strong className="text-slate-900 dark:text-white">
                &ldquo;{getDocumentTitle(document)}&rdquo;
              </strong>
              ? Toàn bộ các vector tương ứng trong cơ sở dữ liệu sẽ bị thu hồi.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteDialogOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
