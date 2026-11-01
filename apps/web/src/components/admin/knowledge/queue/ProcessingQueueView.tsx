"use client";

import React from "react";
import { KNOWLEDGE_DEMO_MODE } from "@/lib/knowledgeDemo";
import { SAMPLE_PROCESSING_QUEUE } from "@/data/processingQueueMock";
import { ProcessingQueueContent } from "./ProcessingQueueContent";
import { LiveProcessingQueue } from "./LiveProcessingQueue";

/** Real queue from the API; the sample artboard only in demo mode (NEXT_PUBLIC_KNOWLEDGE_DEMO). */
export function ProcessingQueueView() {
  return KNOWLEDGE_DEMO_MODE ? <ProcessingQueueContent queue={SAMPLE_PROCESSING_QUEUE} /> : <LiveProcessingQueue />;
}
