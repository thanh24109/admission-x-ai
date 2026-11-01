"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/apiClient";
import type { PipelineExtraction, PipelineJob, PipelineVersion } from "@/lib/ingestion";
import type { IngestionService } from "@/services/ingestionService";

// While a job of the document is waiting or running, the tabs refresh themselves this often.
const POLL_MS = 3000;

export interface DocumentPipelineData {
  extraction: PipelineExtraction | null;
  jobs: PipelineJob[];
  versions: PipelineVersion[];
}

/**
 * Jobs, versions and the current draft of a document from the API. Polls while a job is
 * active and calls `onSettled` once it finishes, so the page can reload the document state.
 */
export function useDocumentPipeline(
  service: IngestionService,
  documentId: string,
  enabled: boolean,
  onSettled?: () => void
) {
  const [data, setData] = useState<DocumentPipelineData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wasActive = useRef(false);

  const load = useCallback(async () => {
    try {
      const [jobs, versions, extraction] = await Promise.all([
        service.jobs(documentId),
        service.versions(documentId),
        service.extraction(documentId),
      ]);
      setData({ jobs, versions, extraction });
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tải được dữ liệu xử lý của tài liệu.");
    }
  }, [service, documentId]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const active = data?.jobs.some((job) => job.status === "queued" || job.status === "running") ?? false;
  useEffect(() => {
    if (!enabled) return;
    if (wasActive.current && !active) onSettled?.();
    wasActive.current = active;
    if (!active) return;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [enabled, active, load, onSettled]);

  return { data, error, active, reload: load };
}
