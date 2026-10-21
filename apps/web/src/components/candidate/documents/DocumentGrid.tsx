"use client";

import React from "react";
import { AcademicDocument } from "@/types/academicDocument";
import { DocumentCard } from "./DocumentCard";

interface DocumentGridProps {
  documents: AcademicDocument[];
  onOpenDetail?: (doc: AcademicDocument) => void;
}

export function DocumentGrid({ documents, onOpenDetail }: DocumentGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 xl:gap-6 items-stretch">
      {documents.map((doc) => (
        <DocumentCard key={doc.id} document={doc} onOpenDetail={onOpenDetail} />
      ))}
    </div>
  );
}
