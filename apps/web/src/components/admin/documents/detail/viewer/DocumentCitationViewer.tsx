"use client";

import React, { useState, useEffect } from "react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { DocumentChunk } from "@/types/documentChunk";
import { AdminPdfViewer } from "./AdminPdfViewer";
import { ChunkListPanel } from "./ChunkListPanel";
import { ChunkDetailsPanel } from "./ChunkDetailsPanel";
import { CitationPreviewCard } from "./CitationPreviewCard";

interface DocumentCitationViewerProps {
  document: KnowledgeDocument;
  chunks: DocumentChunk[];
  initialChunkId?: string;
  initialPage?: number;
}

export function DocumentCitationViewer({
  document,
  chunks,
  initialChunkId,
  initialPage = 12,
}: DocumentCitationViewerProps) {
  // Determine initially selected chunk (default to Chunk #29 or first chunk)
  const defaultChunk =
    chunks.find((c) => c.id === initialChunkId) ||
    chunks.find((c) => c.chunkIndex === 29) ||
    chunks[0] ||
    null;

  const [selectedChunk, setSelectedChunk] = useState<DocumentChunk | null>(defaultChunk);
  const [currentPage, setCurrentPage] = useState<number>(
    defaultChunk ? defaultChunk.pageNumber : initialPage
  );

  // Synchronize when a chunk is selected
  const handleSelectChunk = (chunk: DocumentChunk) => {
    setSelectedChunk(chunk);
    setCurrentPage(chunk.pageNumber);
  };

  const handleNavigateToPage = (page: number) => {
    setCurrentPage(page);
  };

  return (
    <div className="space-y-6">
      {/* 3-Panel Layout matching Section 12:
          Left (50% on xl): PDF Viewer
          Middle (25% on xl): Chunk Search & Chunk List
          Right (25% on xl): Selected Chunk Details & Citation Preview
      */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ======================================================== */}
        {/* 1. LEFT PANEL (50%): PDF Viewer Canvas & Controls         */}
        {/* ======================================================== */}
        <div className="lg:col-span-12 xl:col-span-6 space-y-4">
          <AdminPdfViewer
            document={document}
            currentPage={currentPage}
            onPageChange={handleNavigateToPage}
            selectedChunk={selectedChunk || undefined}
            totalPages={28}
          />
        </div>

        {/* ======================================================== */}
        {/* 2. MIDDLE PANEL (25%): Extracted Chunk Search & List      */}
        {/* ======================================================== */}
        <div className="lg:col-span-6 xl:col-span-3 space-y-4">
          <ChunkListPanel
            chunks={chunks}
            selectedChunkId={selectedChunk?.id || null}
            onSelectChunk={handleSelectChunk}
          />
        </div>

        {/* ======================================================== */}
        {/* 3. RIGHT PANEL (25%): Chunk Details & Citation Inspector */}
        {/* ======================================================== */}
        <div className="lg:col-span-6 xl:col-span-3 space-y-4">
          <ChunkDetailsPanel
            chunk={selectedChunk}
            onNavigateToPage={handleNavigateToPage}
          />

          <CitationPreviewCard
            chunk={selectedChunk}
            onNavigateToPage={handleNavigateToPage}
          />
        </div>
      </div>
    </div>
  );
}
