"use client";

import React from "react";
import { useParams } from "next/navigation";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { DocumentDetailPage } from "@/components/candidate/documents/DocumentDetailPage";
import { getDocumentById } from "@/data/academicDocumentsMock";

export default function DocumentDetailRoute() {
  const params = useParams();
  const rawId = params?.documentId;
  const documentId = Array.isArray(rawId) ? rawId[0] : (rawId as string) || "";
  const document = getDocumentById(documentId);

  return (
    <CandidateLayout variant="dashboard">
      <DocumentDetailPage document={document} />
    </CandidateLayout>
  );
}
