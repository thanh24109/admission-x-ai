"use client";

import { useMemo } from "react";
import { useAuth } from "@/lib/authContext";
import { createLibraryService } from "@/services/libraryService";

export function useLibraryService() {
  const { authFetch } = useAuth();
  return useMemo(() => createLibraryService(authFetch), [authFetch]);
}
