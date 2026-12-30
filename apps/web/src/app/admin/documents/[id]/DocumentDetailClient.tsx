"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { CategoryOption, KnowledgeDocument } from "@/types/knowledgeDocument";
import { KNOWLEDGE_CATEGORIES, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { DocumentDetailHeader } from "@/components/admin/documents/detail/DocumentDetailHeader";
import {
  DocumentDetailTabs,
  DocumentDetailTabKey,
  DocumentTabBadge,
  resolveDocumentTab,
} from "@/components/admin/documents/detail/DocumentDetailTabs";
import { SampleDataNotice } from "@/components/admin/documents/detail/SampleDataNotice";
import { StateHeaderActions } from "@/components/admin/documents/detail/StateHeaderActions";
import { DocumentPipelineDetails } from "@/types/documentPipeline";
import { DocumentProcessingTab } from "@/components/admin/documents/detail/DocumentProcessingTab";
import { DocumentChunksTab } from "@/components/admin/documents/detail/DocumentChunksTab";
import { DocumentOverviewTab } from "@/components/admin/documents/detail/DocumentOverviewTab";
import { DocumentExtractedTab } from "@/components/admin/documents/detail/DocumentExtractedTab";
import { DocumentConfigTab } from "@/components/admin/documents/detail/DocumentConfigTab";
import { EditDocumentDialog } from "@/components/admin/knowledge/EditDocumentDialog";
import { DocumentPreviewDialog } from "@/components/admin/knowledge/DocumentPreviewDialog";
import { documentDetailService } from "@/services/documentDetailService";
import { createKnowledgeDocumentService } from "@/services/knowledgeDocumentService";
import { createReviewService } from "@/services/reviewService";
import { LiveReviewTab } from "@/components/admin/documents/detail/live/LiveReviewTab";
import { LiveChunksTab } from "@/components/admin/documents/detail/live/LiveChunksTab";
import { createDocumentCategoryService } from "@/services/documentCategoryService";
import { ApiError } from "@/lib/apiClient";
import { isApiDocumentId, isImported } from "@/lib/knowledgeDocuments";
import { KNOWLEDGE_DEMO_MODE } from "@/lib/knowledgeDemo";
import { demoKnowledgeDocumentService } from "@/services/mockKnowledgeDocumentService";
import { useAuth } from "@/lib/authContext";
import { canStartExtraction, extractActionLabel } from "@/lib/ingestion";
import { createIngestionService } from "@/services/ingestionService";
import { useDocumentExtraction } from "@/components/admin/knowledge/useDocumentExtraction";
import { PipelineUnavailable } from "@/components/admin/documents/detail/PipelineUnavailable";
import { useDocumentPipeline } from "@/components/admin/documents/detail/live/useDocumentPipeline";
import { LiveOverviewTab } from "@/components/admin/documents/detail/live/LiveOverviewTab";
import { LiveProcessingTab } from "@/components/admin/documents/detail/live/LiveProcessingTab";
import { LiveExtractedTab } from "@/components/admin/documents/detail/live/LiveExtractedTab";
import { CorpusProcessTimeline } from "@/components/admin/documents/detail/live/CorpusProcessTimeline";
import { CorpusConfigCard } from "@/components/admin/documents/detail/live/CorpusConfigCard";

function apiMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

interface DocumentDetailClientProps {
  document: KnowledgeDocument;
  /** Sample pipeline of a mock document; null for documents from the API. */
  pipeline: DocumentPipelineDetails | null;
  initialTab?: string;
}

export function DocumentDetailClient({
  document: initialDoc,
  pipeline,
  initialTab,
}: DocumentDetailClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { authFetch, user } = useAuth();
  const service = useMemo(() => createKnowledgeDocumentService(authFetch), [authFetch]);
  const categoryService = useMemo(() => createDocumentCategoryService(authFetch), [authFetch]);
  const ingestionService = useMemo(() => createIngestionService(authFetch), [authFetch]);
  const reviewService = useMemo(() => createReviewService(authFetch), [authFetch]);
  const isLive = isApiDocumentId(initialDoc.id);
  // In demo mode, edits made on the list page (in the browser) apply here too.
  const isDemo = KNOWLEDGE_DEMO_MODE && !isLive;
  const isAdmin = user?.role === "ADMIN";

  const [document, setDocument] = useState<KnowledgeDocument>(initialDoc);
  // The server page cannot call the API (the access token lives in the browser), so real
  // documents are loaded here; until then nothing of the mock placeholder is shown.
  const [liveState, setLiveState] = useState<"loading" | "ready" | "not_found" | "error">(
    isLive ? "loading" : "ready"
  );
  const [liveError, setLiveError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryOption[]>(KNOWLEDGE_CATEGORIES);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const loadLiveDocument = useCallback(async (silent = false) => {
    if (!silent) setLiveState("loading");
    try {
      setDocument(await service.get(initialDoc.id));
      setLiveState("ready");
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setLiveState("not_found");
      } else {
        setLiveError(apiMessage(error, "Không tải được thông tin tài liệu."));
        setLiveState("error");
      }
    }
  }, [service, initialDoc.id]);

  useEffect(() => {
    if (!isLive) return;
    loadLiveDocument();
    categoryService
      .list()
      .then((items) => setCategories(items.map(({ id, name }) => ({ id, name }))))
      .catch(() => setCategories([]));
  }, [isLive, loadLiveDocument, categoryService]);

  // Jobs, versions and draft of a document from the API; the document state is reloaded
  // when a job finishes so the header and the lifecycle strip follow.
  const reloadDocumentQuietly = useCallback(() => {
    loadLiveDocument(true);
  }, [loadLiveDocument]);
  const livePipeline = useDocumentPipeline(
    ingestionService,
    initialDoc.id,
    isLive && liveState === "ready",
    reloadDocumentQuietly
  );

  useEffect(() => {
    if (!isDemo) return;
    demoKnowledgeDocumentService
      .get(initialDoc.id)
      .then(setDocument)
      .catch(() => {
        // Not in the demo list (e.g. an id typed in the URL): keep the server's placeholder.
      });
  }, [isDemo, initialDoc.id]);

  // The tab lives in ?tab= so links and back/forward open the right one.
  const queryTab = resolveDocumentTab(searchParams.get("tab"));
  const [focusChunkId, setFocusChunkId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DocumentDetailTabKey>(
    queryTab ?? resolveDocumentTab(initialTab) ?? "overview"
  );

  useEffect(() => {
    if (queryTab && queryTab !== activeTab) setActiveTab(queryTab);
  }, [queryTab, activeTab]);

  const handleTabChange = (tab: DocumentDetailTabKey) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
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

  const reloadPipeline = livePipeline.reload;

  // Signed URL of the original (PDF or picture), shown next to the text in the review tab.
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const showsOriginal = ["pdf", "jpg", "png"].includes(document.fileType ?? "");
  useEffect(() => {
    if (!isLive || liveState !== "ready" || !showsOriginal) return;
    let cancelled = false;
    service
      .fileUrl(document.id, true)
      .then((link) => !cancelled && setOriginalUrl(link.url))
      .catch(() => !cancelled && setOriginalUrl(null));
    return () => {
      cancelled = true;
    };
  }, [isLive, liveState, showsOriginal, service, document.id]);
  // "Văn bản bị thay thế" of the review form: documents of the knowledge base by name or number.
  const searchDocuments = useCallback(
    async (query: string) => {
      const found = await service.list(
        { search: query, category: "", fileType: "", status: "", sortBy: "newest" },
        1,
        10
      );
      return found.items.map((item) => ({ id: item.id, title: getDocumentTitle(item), docCode: item.meta?.docCode ?? null }));
    },
    [service]
  );
  const onExtractionStarted = useCallback(
    (started: { document: KnowledgeDocument }) => {
      setDocument(started.document);
      reloadPipeline();
    },
    [reloadPipeline]
  );
  const extraction = useDocumentExtraction(ingestionService, showToast, onExtractionStarted);
  // Imported EPU documents are read only (the API answers 409 imported_document_locked).
  const imported = isImported(document);
  const canExtract =
    isLive && isAdmin && !imported && canStartExtraction(document.fileType, document.pipeline);

  // Send the pages still waiting for Gemini (or failed) to Gemini again (ADMIN).
  const [sendingToGemini, setSendingToGemini] = useState(false);
  const sendToGemini = async () => {
    setSendingToGemini(true);
    try {
      const started = await ingestionService.sendToGemini(document.id);
      setDocument(started.document);
      reloadPipeline();
      showToast("Đã đưa các trang vào hàng chờ Gemini đọc.", "success");
    } catch (error) {
      showToast(apiMessage(error, "Không gửi được các trang cho Gemini."), "error");
    } finally {
      setSendingToGemini(false);
    }
  };

  // Reprocess action
  const handleReprocess = async () => {
    if (isLive && document.pipeline) {
      if (canExtract) extraction.start(document);
      return;
    }
    if (isLive) {
      setIsReprocessing(true);
      try {
        setDocument(await service.reprocess(document.id));
        showToast("Đã đưa tài liệu vào hàng chờ xử lý lại.", "success");
      } catch (error) {
        showToast(apiMessage(error, "Không thể gửi yêu cầu xử lý lại."), "error");
      } finally {
        setIsReprocessing(false);
      }
      return;
    }
    setIsReprocessing(true);
    showToast("Đang kích hoạt lại quy trình trích xuất và embedding...", "warning");

    try {
      const res = await documentDetailService.retryProcessing(document.id);
      setIsReprocessing(false);
      showToast(res.message, "success");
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
    if (isLive || isDemo) {
      // Errors propagate to the dialog, which stays open and shows them.
      const updated = await (isDemo ? demoKnowledgeDocumentService : service).update(document, updatedData);
      setDocument(updated);
      showToast(`Đã cập nhật thông tin tài liệu "${getDocumentTitle(updated)}".`);
      return;
    }
    setDocument((prev) => ({
      ...prev,
      title: updatedData.title,
      description: updatedData.description,
      keywords: updatedData.keywords,
    }));
    showToast(`Đã cập nhật thông tin tài liệu "${updatedData.title}" thành công!`);
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    setIsDeleteDialogOpen(false);
    if (isLive) {
      try {
        await service.remove(document.id);
      } catch (error) {
        showToast(apiMessage(error, "Không xóa được tài liệu."), "error");
        return;
      }
    }
    if (isDemo) await demoKnowledgeDocumentService.remove(document.id).catch(() => {});
    showToast(`Đã xóa tài liệu "${getDocumentTitle(document)}". Đang quay lại danh sách...`, "success");
    setTimeout(() => {
      router.push("/admin/documents");
    }, 1200);
  };

  const handleLiveDownload = async () => {
    try {
      const { url, fileName } = await service.fileUrl(document.id);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.rel = "noopener";
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
    } catch (error) {
      showToast(apiMessage(error, "Không tải được tệp."), "error");
    }
  };
  const closePreview = useCallback(() => setIsPreviewOpen(false), []);
  const loadPreviewUrl = useCallback(
    async (doc: KnowledgeDocument) => (await service.fileUrl(doc.id, true)).url,
    [service]
  );
  const previewError = useCallback(
    (error: unknown) => apiMessage(error, "Không mở được tài liệu. Vui lòng thử lại."),
    []
  );

  // Mock documents fall back to the sample PDF shipped with the app.
  const handleSampleDownload = () => {
    const link = window.document.createElement("a");
    link.href = document.fileUrl || "/asset/sample-academic-document.pdf";
    link.download = document.filename;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
  };

  // The preview dialog cannot jump to a page; the sample PDF opens at the page in a new tab.
  const openDocumentPage = (page: number) => {
    if (isLive) {
      setIsPreviewOpen(true);
      return;
    }
    window.open(`${document.fileUrl || "/asset/sample-academic-document.pdf"}#page=${page}`, "_blank", "noopener");
  };

  const liveData = livePipeline.data;
  const latestRun = pipeline?.runs[0];
  const runWarnings = latestRun?.stages.filter((stage) => stage.status === "warning").length ?? 0;
  const tabBadges: Partial<Record<DocumentDetailTabKey, DocumentTabBadge>> = {};
  if (runWarnings > 0) tabBadges.processing = { label: `${runWarnings} cảnh báo`, tone: "warning" };
  if (pipeline?.active?.kind === "running") tabBadges.processing = { label: "Đang chạy", tone: "info" };
  if (pipeline?.active?.kind === "failed") tabBadges.processing = { label: "Lỗi", tone: "warning" };
  const tabLabels: Partial<Record<DocumentDetailTabKey, string>> =
    pipeline?.active?.kind === "needs_review" ? { extracted: "Nội dung trích xuất · đối chiếu" } : {};
  if (pipeline?.insights) tabBadges.chunks = { label: String(pipeline.insights.chunks.count), tone: "neutral" };
  if (isLive && livePipeline.active) tabBadges.processing = { label: "Đang chạy", tone: "info" };
  if (isLive && liveData?.jobs[0]?.status === "failed") tabBadges.processing = { label: "Lỗi", tone: "warning" };
  const waitingPages = liveData?.extraction?.pages.filter((page) => page.status === "needs_vlm").length ?? 0;
  const failedPages = liveData?.extraction?.pages.filter((page) => page.status === "failed").length ?? 0;
  if (isLive && waitingPages > 0) tabBadges.extracted = { label: `${waitingPages} chờ Gemini`, tone: "warning" };
  else if (isLive && failedPages > 0) tabBadges.extracted = { label: `${failedPages} Gemini lỗi`, tone: "warning" };
  const geminiJob = liveData?.jobs.find(
    (job) => job.stage === "vlm" && (job.status === "queued" || job.status === "running")
  );
  const geminiRunning = geminiJob !== undefined;
  // The review tab reloads when the pipeline moves (approvals, index job).
  const reviewRefreshKey = [
    document.pipeline?.reviewStatus,
    document.pipeline?.indexStatus,
    document.pipeline?.currentVersionId,
    liveData?.jobs[0]?.id,
    liveData?.jobs[0]?.status,
  ].join(":");
  const reviewPending =
    document.pipeline?.reviewStatus === "needs_extraction_review" ||
    document.pipeline?.reviewStatus === "needs_curation_review";
  if (isLive && reviewPending) tabBadges.review = { label: "Cần duyệt", tone: "warning" };

  if (liveState !== "ready") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[460px] text-center p-8 bg-white dark:bg-[#0A1730] rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs">
        {liveState === "loading" ? (
          <div role="status" className="flex flex-col items-center gap-3 text-sm text-[#64748B] dark:text-[#94A3B8]">
            <Loader2 className="w-7 h-7 animate-spin text-[#0866F5]" />
            <span>Đang tải thông tin tài liệu...</span>
          </div>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mb-4">
              <FileText className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#07164F] dark:text-white mb-2">
              {liveState === "not_found" ? "Không tìm thấy tài liệu" : "Không tải được tài liệu"}
            </h2>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mb-6">
              {liveState === "not_found"
                ? "Tài liệu không tồn tại hoặc đã bị xóa khỏi kho tri thức."
                : liveError}
            </p>
            <div className="flex items-center gap-2.5">
              {liveState === "error" && (
                <button
                  type="button"
                  onClick={() => loadLiveDocument()}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Thử lại
                </button>
              )}
              <Link
                href="/admin/documents"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-sm font-semibold transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại Nguồn tri thức</span>
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }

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

      {pipeline?.isSample && <SampleDataNotice />}

      <DocumentDetailHeader
        document={document}
        pipeline={pipeline}
        onView={() => openDocumentPage(1)}
        onEdit={() => setIsEditDialogOpen(true)}
        onReprocess={handleReprocess}
        onDownload={isLive ? handleLiveDownload : handleSampleDownload}
        onDelete={() => setIsDeleteDialogOpen(true)}
        isReprocessing={isReprocessing || extraction.busyId === document.id}
        canDelete={!isLive || (isAdmin && !imported)}
        readOnly={imported}
        extractLabel={canExtract ? extractActionLabel(document.pipeline) : undefined}
        actions={
          pipeline?.active ? <StateHeaderActions state={pipeline.active} onNavigateTab={handleTabChange} /> : undefined
        }
      />

      <DocumentDetailTabs activeTab={activeTab} onTabChange={handleTabChange} badges={tabBadges} labels={tabLabels} />

      {/* 3. DYNAMIC TAB CONTENT */}
      <div>
        {isLive && activeTab === "overview" && (
          <div className="animate-in fade-in duration-150">
            <LiveOverviewTab
              document={document}
              data={liveData}
              onNavigateTab={handleTabChange}
              onEdit={() => setIsEditDialogOpen(true)}
              onExtract={canExtract ? () => extraction.start(document) : undefined}
              extractLabel={extractActionLabel(document.pipeline)}
              isExtracting={extraction.busyId === document.id}
            />
          </div>
        )}

        {isLive && imported && activeTab === "processing" && (
          <div className="animate-in fade-in duration-150">
            <CorpusProcessTimeline
              document={document}
              version={liveData ? (liveData.extraction?.version ?? null) : undefined}
              onNavigateTab={handleTabChange}
            />
          </div>
        )}

        {isLive && !imported && activeTab === "processing" && (
          <div className="animate-in fade-in duration-150">
            <LiveProcessingTab
              jobs={liveData?.jobs ?? null}
              error={livePipeline.error}
              onReload={livePipeline.reload}
            />
          </div>
        )}

        {isLive && activeTab === "extracted" && (
          <div className="animate-in fade-in duration-150">
            <LiveExtractedTab
              extraction={liveData?.extraction}
              error={livePipeline.error}
              onOpenOriginal={() => openDocumentPage(1)}
              documentTitle={getDocumentTitle(document)}
              geminiRunning={geminiRunning}
              geminiRetryAt={geminiJob?.status === "queued" ? geminiJob.retryAt : null}
              geminiNote={geminiJob?.status === "queued" ? geminiJob.error : null}
              onSendToGemini={isAdmin && !livePipeline.active ? sendToGemini : undefined}
              sendingToGemini={sendingToGemini}
            />
          </div>
        )}

        {isLive && activeTab === "review" && (
          <div className="animate-in fade-in duration-150">
            <LiveReviewTab
              documentId={document.id}
              service={reviewService}
              isAdmin={isAdmin && !imported}
              fileType={document.fileType ?? ""}
              originalUrl={originalUrl}
              onOpenOriginal={() => openDocumentPage(1)}
              searchDocuments={searchDocuments}
              refreshKey={reviewRefreshKey}
              onChanged={() => {
                reloadDocumentQuietly();
                reloadPipeline();
              }}
              showToast={showToast}
            />
          </div>
        )}

        {!isLive && activeTab === "review" && (
          <div className="animate-in fade-in duration-150">
            <PipelineUnavailable
              title="Không có dữ liệu duyệt"
              description="Tài liệu mẫu không có bước duyệt. Duyệt và sàng lọc chỉ có với tài liệu thật từ API."
            />
          </div>
        )}

        {isLive && activeTab === "chunks" && (
          <div className="animate-in fade-in duration-150">
            <LiveChunksTab
              documentId={document.id}
              service={reviewService}
              refreshKey={reviewRefreshKey}
              onOpenReview={() => handleTabChange("review")}
            />
          </div>
        )}

        {isLive && imported && activeTab === "config" && (
          <div className="animate-in fade-in duration-150">
            <CorpusConfigCard document={document} version={liveData?.extraction?.version} />
          </div>
        )}

        {isLive && !imported && activeTab === "config" && (
          <div className="animate-in fade-in duration-150">
            <PipelineUnavailable
              title="Chưa có cấu hình pipeline"
              description="Màn cấu hình pipeline chưa được xây. Model và tham số hiện đặt trong .env (GEMINI_VLM_MODELS, EMBEDDING_MODEL, OPENAI_CHAT_MODELS, GEMINI_CHAT_MODELS, RAG_TOP_K, RAG_MIN_SIMILARITY)."
            />
          </div>
        )}

        {!isLive && activeTab === "overview" && (
          <div className="animate-in fade-in duration-150">
            <DocumentOverviewTab
              document={document}
              pipeline={pipeline}
              onNavigateTab={handleTabChange}
              onEdit={() => setIsEditDialogOpen(true)}
              onReprocess={handleReprocess}
              isReprocessing={isReprocessing}
            />
          </div>
        )}

        {!isLive && activeTab === "processing" && (
          <div className="animate-in fade-in duration-150">
            <DocumentProcessingTab pipeline={pipeline} />
          </div>
        )}

        {!isLive && activeTab === "chunks" && (
          <div className="animate-in fade-in duration-150">
            <DocumentChunksTab
              pipeline={pipeline}
              documentTitle={getDocumentTitle(document)}
              categoryName={document.categoryName}
              focusChunkId={focusChunkId}
              onOpenPage={openDocumentPage}
            />
          </div>
        )}

        {!isLive && activeTab === "extracted" && (
          <div className="animate-in fade-in duration-150">
            <DocumentExtractedTab
              pipeline={pipeline}
              documentTitle={getDocumentTitle(document)}
              onOpenChunks={(chunkId) => {
                setFocusChunkId(chunkId ?? null);
                handleTabChange("chunks");
              }}
            />
          </div>
        )}

        {!isLive && activeTab === "config" && (
          <div className="animate-in fade-in duration-150">
            <DocumentConfigTab pipeline={pipeline} />
          </div>
        )}
      </div>

      {extraction.dialog}

      {/* Edit Metadata Dialog */}
      <EditDocumentDialog
        isOpen={isEditDialogOpen}
        document={document}
        categories={categories}
        onClose={() => setIsEditDialogOpen(false)}
        onSave={handleSaveEdit}
      />

      {isLive && (
        <DocumentPreviewDialog
          isOpen={isPreviewOpen}
          document={document}
          loadUrl={loadPreviewUrl}
          onDownload={handleLiveDownload}
          onClose={closePreview}
          errorMessage={previewError}
        />
      )}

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
