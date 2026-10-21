"use client";

import React from "react";
import { AcademicDocument } from "@/types/academicDocument";
import { PdfViewer } from "./PdfViewer";
import { DocumentPreviewFallback } from "./DocumentPreviewFallback";

interface DocumentViewerProps {
  document: AcademicDocument;
  targetPage?: number;
}

export function DocumentViewer({ document, targetPage = 1 }: DocumentViewerProps) {
  if (document.fileType === "docx") {
    return <DocumentPreviewFallback document={document} />;
  }

  return <PdfViewer document={document} initialPage={targetPage} />;
}
