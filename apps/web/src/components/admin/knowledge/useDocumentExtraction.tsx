"use client";

import React, { useCallback, useRef, useState } from "react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { ApiError } from "@/lib/apiClient";
import { EXTRACTION_MODE_TEXT, ExtractionPreview } from "@/lib/ingestion";
import { ExtractionChoice, ExtractionStarted, IngestionService } from "@/services/ingestionService";
import { ExtractDialog } from "./ExtractDialog";

type Notify = (message: string, type?: "success" | "error" | "warning") => void;

/**
 * "Trích xuất" of a document: opens ExtractDialog, loads the pre-check of its pages, and queues
 * the extraction in the mode the ADMIN picks. Render `dialog` once in the page.
 */
export function useDocumentExtraction(
  service: IngestionService,
  notify: Notify,
  onStarted: (started: ExtractionStarted) => void
) {
  const [target, setTarget] = useState<KnowledgeDocument | null>(null);
  const [preview, setPreview] = useState<ExtractionPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Ignore a pre-check that arrives after the dialog was closed or opened for another document.
  const requestRef = useRef(0);

  const start = useCallback(
    async (document: KnowledgeDocument) => {
      const request = ++requestRef.current;
      setTarget(document);
      setPreview(null);
      setPreviewError(null);
      try {
        const result = await service.preview(document.id);
        if (request === requestRef.current) setPreview(result);
      } catch (error) {
        if (request === requestRef.current) {
          setPreviewError(error instanceof ApiError ? error.message : "Không kiểm tra được tài liệu.");
        }
      }
    },
    [service]
  );

  const close = useCallback(() => {
    requestRef.current += 1;
    setTarget(null);
  }, []);

  const submit = useCallback(
    async (choice: ExtractionChoice) => {
      if (!target) return;
      setBusyId(target.id);
      try {
        const started = await service.extract(target.id, choice);
        notify(
          `Đã đưa "${getDocumentTitle(target)}" vào hàng đợi trích xuất (phiên bản ${started.version.versionNo}, ${EXTRACTION_MODE_TEXT[choice.mode].label}).`
        );
        close();
        onStarted(started);
      } catch (error) {
        notify(error instanceof ApiError ? error.message : "Không gửi được yêu cầu trích xuất.", "error");
      } finally {
        setBusyId(null);
      }
    },
    [target, service, notify, close, onStarted]
  );

  const dialog = (
    <ExtractDialog
      document={target}
      preview={preview}
      previewError={previewError}
      isSubmitting={target !== null && busyId === target.id}
      onClose={close}
      onSubmit={submit}
    />
  );

  return { start, busyId, dialog };
}
