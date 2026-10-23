export type ProcessingStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped"
  | "cancelled";

export type StageId =
  | "upload"
  | "extract"
  | "chunk"
  | "embedding"
  | "indexing"
  | "completed";

export interface ProcessingStage {
  id: StageId;
  stageNumber: number;
  name: string;
  subDescription: string;
  status: ProcessingStatus;
  startedAt?: string;
  completedAt?: string;
  durationSeconds?: number;
  errorMessage?: string;
  details?: string[];
  metrics?: Record<string, string | number>;
}

export type ProcessingLogLevel = "INFO" | "SUCCESS" | "WARNING" | "ERROR";

export interface ProcessingLogItem {
  id: string;
  timestamp: string;
  stage: string;
  level: ProcessingLogLevel;
  message: string;
  details?: string;
}

export interface ProcessingMetrics {
  totalPages: number;
  extractedPages: number;
  chunkCount: number;
  embeddedChunkCount: number;
  indexedVectorCount: number;
}

export interface DocumentProcessingDetails {
  documentId: string;
  status: ProcessingStatus;
  progressPercent: number;
  currentStageIndex: number;
  currentStageName: string;
  startedAt: string;
  elapsedTime: string;
  stages: ProcessingStage[];
  metrics: ProcessingMetrics;
  metadata: {
    filename: string;
    categoryName: string;
    fileType: string;
    fileSize: string;
    pageCount: number;
    language: string;
    uploader: string;
    startedAt: string;
    lastUpdatedAt: string;
    embeddingModel: string;
    embeddingDimensions: number;
    chunkSize: number;
    chunkOverlap: number;
    vectorCollection: string;
    ocrFallbackUsed: boolean;
  };
  logs: ProcessingLogItem[];
}
