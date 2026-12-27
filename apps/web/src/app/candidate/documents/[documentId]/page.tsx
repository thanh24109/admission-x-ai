"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import {
  DocumentDetailPage,
  DocumentDetailSkeleton,
} from "@/components/candidate/documents/DocumentDetailPage";
import { useLibraryService } from "@/components/candidate/documents/useLibrary";
import { ApiError } from "@/lib/apiClient";
import type { LibraryDetail } from "@/lib/library";

type State =
  | { status: "loading" }
  | { status: "ready"; document: LibraryDetail }
  | { status: "missing" }
  | { status: "error"; message: string };

export default function DocumentDetailRoute() {
  const params = useParams();
  const rawId = params?.documentId;
  const documentId = Array.isArray(rawId) ? rawId[0] : (rawId as string) || "";
  const service = useLibraryService();
  const [state, setState] = useState<State>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: "loading" });
    service
      .get(documentId)
      .then((document) => active && setState({ status: "ready", document }))
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) setState({ status: "missing" });
        else setState({ status: "error", message: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      active = false;
    };
  }, [service, documentId, reloadKey]);

  return (
    <CandidateLayout variant="dashboard">
      {state.status === "loading" ? (
        <DocumentDetailSkeleton />
      ) : (
        <DocumentDetailPage
          document={state.status === "ready" ? state.document : undefined}
          error={state.status === "error" ? state.message : undefined}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}
    </CandidateLayout>
  );
}
