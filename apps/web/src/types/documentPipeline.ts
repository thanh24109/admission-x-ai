/**
 * Ingestion pipeline of one knowledge document, as shown on /admin/documents/[id].
 *
 * The API does not expose the pipeline yet (docs/knowledge-sources/02-implementation.md):
 * these shapes are filled by sample data (data/documentPipelineMock.ts) and are what the
 * detail tabs expect once real endpoints exist.
 */

export type PipelineStageStatus = "done" | "warning" | "running" | "paused" | "failed" | "pending";

export interface PipelineStage {
  id: string;
  name: string;
  /** What the stage does, independent of the run. */
  description: string;
  status: PipelineStageStatus;
  /** "23:12:10" */
  startedAt?: string;
  /** "41s", "1m 52s" */
  duration?: string;
  durationSeconds: number;
  /** Outcome of the stage in this run. */
  result?: string;
  warning?: string;
  error?: { code: string; message: string; hint: string };
}

export type PipelineRunStatus =
  | "completed"
  | "completed_with_warnings"
  | "running"
  | "needs_review"
  | "failed"
  | "superseded";

export type PipelineLogLevel = "INFO" | "SUCCESS" | "WARNING" | "ERROR";

export interface PipelineLog {
  time: string;
  stage: string;
  level: PipelineLogLevel;
  message: string;
}

export interface PipelineRun {
  number: number;
  status: PipelineRunStatus;
  /** "25/10/2026 23:12:10" */
  startedAt: string;
  finishedAt?: string;
  duration?: string;
  triggeredBy: string;
  configVersion: string;
  jobId: string;
  /** One line for the list of runs. */
  summary: string;
  stages: PipelineStage[];
  logs: PipelineLog[];
}

/** Official facts of the text (number, issuer, validity...), not stored by the API yet. */
export interface DocumentFacts {
  docNumber: string;
  docType: string;
  issuer: string;
  issuedAt: string;
  validity: string;
  audience: string;
  visibility: string;
  language: string;
  pageCount: number;
}

export interface DocumentInsights {
  pages: { extracted: number; total: number; ocr: number };
  chunks: { count: number; averageTokens: number; strategy: string };
  vectors: { indexed: number; total: number; collection: string };
  citations30d: { count: number; topChunk: string };
}

export type DocumentDetailTab = "overview" | "processing" | "extracted" | "chunks" | "config";

export interface QualityWarning {
  title: string;
  detail: string;
  action: { label: string; tab: DocumentDetailTab };
}

export interface RelatedDocument {
  relation: "replaces" | "attachment";
  title: string;
  note: string;
}

export interface DocumentVersion {
  label: string;
  date: string;
  note: string;
  isCurrent: boolean;
}

export type PageSource = "text" | "ocr" | "table";

export interface ExtractedPage {
  page: number;
  source: PageSource;
  /** "Nguồn: text layer · 1.482 ký tự sau làm sạch" */
  note: string;
  cleanText?: string;
  rawText?: string;
  chunkIds: string[];
}

export interface OutlineEntry {
  label: string;
  pages?: string;
  /** 0: chapter, 1: article. */
  level: 0 | 1;
}

export type PipelineChunkStatus = "indexed" | "merge_suggested" | "needs_review";

export interface PipelineChunk {
  id: string;
  page: number;
  tokens: number;
  /** "Chương II › Điều 8 › Khoản 1–3" */
  path: string;
  status: PipelineChunkStatus;
  text: string;
  citations30d: number;
}

export interface RetrievalResult {
  rank: number;
  chunkId: string;
  page: number;
  score: number;
  path: string;
  excerpt: string;
}

export type ChunkStrategy = "structure" | "recursive" | "page";

export interface PipelineConfig {
  version: string;
  /** Category whose defaults this document inherits. */
  inheritedFrom: string;
  chunking: {
    strategy: ChunkStrategy;
    maxTokens: number;
    overlap: number;
    minMergeTokens: number;
    tokenizer: string;
    contextHeader: boolean;
  };
  extraction: {
    parser: string;
    ocrThreshold: number;
    ocrLanguage: string;
    ocrFallback: boolean;
    markdownTables: boolean;
    stripHeaders: boolean;
    unicodeNfc: boolean;
  };
  embedding: { model: string; dimensions: number; collection: string; index: string };
  /** Settings that differ from the category defaults, with the default value. */
  overrides: Partial<Record<"maxTokens" | "overlap" | "minMergeTokens", number>>;
}

export type LifecycleStepState = "done" | "current" | "failed" | "upcoming";

/** One step of the strip under the document title: uploaded → approved → processed → indexed. */
export interface LifecycleStep {
  label: string;
  detail?: string;
  state: LifecycleStepState;
}

export interface DocumentPipelineDetails {
  /** Always true until the API serves pipelines: the screens label the data as a sample. */
  isSample: boolean;
  facts: DocumentFacts;
  lifecycle: LifecycleStep[];
  insights: DocumentInsights;
  summary: string;
  warnings: QualityWarning[];
  related: RelatedDocument[];
  versions: DocumentVersion[];
  /** Newest first. */
  runs: PipelineRun[];
  outline: OutlineEntry[];
  pages: ExtractedPage[];
  chunks: PipelineChunk[];
  retrievalSample: { question: string; results: RetrievalResult[] };
  config: PipelineConfig;
}
