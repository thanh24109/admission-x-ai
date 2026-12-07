export type ChatRole = "user" | "assistant" | "system";

export type CitationProvenanceStatus =
  | "verified_backend"
  | "unverified_allowlisted"
  | "untrusted";

export interface CitationProvenanceMetadata {
  status: CitationProvenanceStatus;
  documentId?: string;
  sourceTier?: "official_epu" | "secondary_gov" | "general";
  verificationHash?: string;
}

export interface ChatCitation {
  id: string;
  title: string;
  source: string;
  page?: string;
  fileType?: "pdf" | "docx" | "url" | "web";
  fileSize?: string;
  url?: string;
  /**
   * @deprecated Matching an allowlisted URL does NOT mean the citation is verified.
   * Kept optional for legacy consumers. Do not rely on this as proof of verification.
   */
  isVerifiedDestination?: boolean;
  /**
   * Whether the URL destination matches the approved navigation allowlist.
   */
  isAllowedDestination?: boolean;
  /**
   * Structured future integration boundary for backend-verified citation records.
   */
  provenance?: CitationProvenanceMetadata;
  documentCategory?: string; // e.g. "Quy chế" | "Hướng dẫn" | "Biểu mẫu"
  issuingOrg?: string; // e.g. "Trường Đại học Điện lực"
  issuingYear?: string; // e.g. "Ban hành năm 2023"
  effectivePeriod?: string; // e.g. "Hiệu lực: 2023–nay"
  chapterSection?: string; // e.g. "Chương IV — Xét và công nhận tốt nghiệp • Trang 1-3"
  relevanceScore?: number; // e.g. 79
  chunkId?: string; // e.g. "#73"
  excerpt?: string; // e.g. verbatim citation excerpt
}

export type ReasoningStepStatus = "completed" | "in_progress" | "pending" | "skipped";

export interface ReasoningStep {
  id: string;
  label: string;
  detail?: string;
  status: ReasoningStepStatus;
  durationMs?: number;
  badge?: string;
  subSteps?: string[];
  toolName?: string;
  toolArgs?: Record<string, unknown> | string;
}

export interface ReasoningTrace {
  routeDecision?: "simple_retrieval" | "multi_step_retrieval" | "out_of_scope" | "faq" | "uncertain" | string;
  routeConfidence?: number;
  routeReason?: string;
  latencyMs?: number;
  model?: string;
  totalTokens?: number;
  steps: ReasoningStep[];
}

/** One step the question pipeline really took (`flow` of POST /chat, rag/pipeline.Flow). */
export interface TurnFlowStep {
  step: string;
  status: string;
  detail?: string;
}

export interface TurnToolCall {
  name: string;
  arguments?: Record<string, unknown> | string;
  resultSummary?: string;
}

/** What the understanding step made of a question (`intent_frame`, docs/intent/DESIGN.md). */
export interface TurnIntentFrame {
  intent: string;
  kind: string;
  slots: Record<string, string>;
  missingSlots: string[];
  searchQueries: string[];
  /** What the intent dispatcher would do (shadow: not applied yet). */
  action?: string;
  actionReason?: string;
  /** llm | rules */
  source?: string;
}

/** What the API reported about how one answer was produced (shown on the admin flow graph). */
export interface TurnTrace {
  flow: TurnFlowStep[];
  routeDecision?: string;
  routeConfidence?: number;
  routeReason?: string;
  latencyMs?: number;
  toolCalls: TurnToolCall[];
  source?: string;
  handover: boolean;
  citationCount: number;
  intentFrame?: TurnIntentFrame;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: string;
  citations?: ChatCitation[];
  extraSources?: string[];
  chips?: string[];
  feedback?: "like" | "dislike" | null;
  /** faq | rag | handover | unavailable (saved answers). */
  source?: string | null;
  handover?: boolean;
  reasoning?: ReasoningTrace;
  /** Only for answers received in this session; saved messages do not carry it. */
  trace?: TurnTrace;
}

export type SuggestionTabKey = "popular" | "by_major" | "admissions" | "tuition";

export interface QuestionSuggestion {
  id: string;
  text: string;
  category: SuggestionTabKey;
}

export interface RelatedDocumentItem {
  id: string;
  title: string;
  source: string;
  fileSize?: string;
  fileType?: "pdf" | "docx" | "url" | "web";
  downloadUrl?: string;
}

export interface AcademicConversation {
  id: string;
  title: string;
  messageCount: number;
  updatedAt: string;
  messages: ChatMessage[];
  selectedCitationId?: string;
  /** Whether `messages` were fetched (the list only brings the titles). */
  loaded?: boolean;
}
