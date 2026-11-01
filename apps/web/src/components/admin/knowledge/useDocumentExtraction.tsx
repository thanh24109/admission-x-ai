"use client";

import React, { useCallback, useState } from "react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { ApiError } from "@/lib/apiClient";
import { confirmationNeeded, ExtractionStarted, IngestionService } from "@/services/ingestionService";
import { ExtractConfirmDialog } from "./ExtractConfirmDialog";

type Notify = (message: string, type?: "success" | "error" | "warning") => void;

/**
 * "Trích xuất" of a document: asks the API, and when it answers confirmation_required (more
 * than 30 pages) shows ExtractConfirmDialog and asks again with confirm_large.
 * Render `dialog` once in the page.
 */
export function useDocumentExtraction(
  service: IngestionService,
  notify: Notify,
  onStarted: (started: ExtractionStarted) => void
) {
  const [pending, setPending] = useState<{
    document: KnowledgeDocument;
    pageCount: number;
    maxPages: number;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = useCallback(
    async (document: KnowledgeDocument, confirmLarge: boolean) => {
      setBusyId(document.id);
      try {
        const started = await service.extract(document.id, confirmLarge);
        setPending(null);
        notify(`Đã đưa "${getDocumentTitle(document)}" vào hàng đợi trích xuất (phiên bản ${started.version.versionNo}).`);
        onStarted(started);
      } catch (error) {
        const confirmation = confirmationNeeded(error);
        if (confirmation && !confirmLarge) {
          setPending({ document, ...confirmation });
        } else {
          setPending(null);
          notify(error instanceof ApiError ? error.message : "Không gửi được yêu cầu trích xuất.", "error");
        }
      } finally {
        setBusyId(null);
      }
    },
    [service, notify, onStarted]
  );

  const start = useCallback((document: KnowledgeDocument) => run(document, false), [run]);
  const close = useCallback(() => setPending(null), []);

  const dialog = (
    <ExtractConfirmDialog
      document={pending?.document ?? null}
      pageCount={pending?.pageCount ?? 0}
      maxPages={pending?.maxPages ?? 0}
      isSubmitting={pending !== null && busyId === pending.document.id}
      onClose={close}
      onConfirm={() => pending && run(pending.document, true)}
    />
  );

  return { start, busyId, dialog };
}
