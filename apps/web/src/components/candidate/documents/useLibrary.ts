"use client";

import { useCallback, useMemo, useState } from "react";
import { useAuth } from "@/lib/authContext";
import { createLibraryService } from "@/services/libraryService";

export function useLibraryService() {
  const { authFetch } = useAuth();
  return useMemo(() => createLibraryService(authFetch), [authFetch]);
}

/** Opens the original file of a document in a new tab (PDF at `page`; others download). */
export function useOpenOriginal() {
  const service = useLibraryService();
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const open = useCallback(
    async (id: string, page?: number | null) => {
      setError(null);
      setOpening(id);
      // Opened before the request so the browser does not block it as a pop-up.
      const tab = window.open("", "_blank");
      try {
        const url = await service.fileUrl(id, page);
        if (tab) {
          tab.opener = null;
          tab.location.href = url;
        } else {
          window.location.href = url;
        }
      } catch (err) {
        tab?.close();
        setError(err instanceof Error ? err.message : "Không mở được tệp gốc.");
      } finally {
        setOpening(null);
      }
    },
    [service],
  );

  return { open, opening, error, clearError: () => setError(null) };
}
