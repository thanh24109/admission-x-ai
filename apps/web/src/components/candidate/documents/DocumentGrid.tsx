"use client";

import React from "react";
import type { LibraryDocument } from "@/lib/library";
import { DocumentCard } from "./DocumentCard";

interface DocumentGridProps {
  documents: LibraryDocument[];
  onOpenOriginal: (doc: LibraryDocument) => void;
}

export function DocumentGrid({ documents, onOpenOriginal }: DocumentGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 xl:gap-6 items-stretch">
      {documents.map((doc) => (
        <DocumentCard
          key={doc.id}
          document={doc}
          onOpenOriginal={onOpenOriginal}
        />
      ))}
    </div>
  );
}
