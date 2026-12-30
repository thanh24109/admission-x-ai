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
  /** [n] of the answer (R3 answers). */
  number?: number;
  /** The sentence the answer quotes, as it is in the passage (checked by the API). */
  quote?: string;
  /** Knowledge document of the passage: its file opens through GET /chat/documents/{id}/file. */
  documentId?: string;
  pages?: number[];
  /** "Chương III > Điều 24. Xử lý kết quả học tập". */
  sectionLabel?: string;
  /** "QĐ 1835". */
  shortName?: string;
  /** "1835/QĐ-ĐHĐL". */
  issuingNumber?: string;
  /** ISO date. */
  issuedOn?: string;
  validity?: DocumentValidity;
  validityNote?: string;
  /** The post on epu.edu.vn the document was published with (allowlisted only). */
  postUrl?: string;
  /** Type of the original file: pdf, docx, doc, pptx, xlsx, jpg, png. */
  originalFileType?: string;
  /** Training regulations: the cohorts (Dxx) they apply to. */
  cohortFrom?: number;
  cohortTo?: number;
}

export type DocumentValidity = "in_force" | "transitional" | "to_verify" | "superseded";

/** What kind of answer it is (R3, docs/rag-epu/PLAN.md); absent for FAQ and older answers. */
export type AnswerStatus =
  | "answered"
  | "not_found"
  | "personal"
  | "document_request"
  | "out_of_scope"
  | "clarify"
  | "unavailable"
  | "greeting";

export interface AnswerPoint {
  text: string;
  citations: number[];
}

/** A document the student asked for, or one of the closest when nothing answered. */
export interface ChatDocumentCard {
  documentId: string;
  title: string;
  docType?: "regulation" | "guide" | "form";
  issuingNumber?: string;
  issuedOn?: string;
  postedOn?: string;
  validity?: DocumentValidity;
  validityNote?: string;
  postUrl?: string;
  fileType?: string;
}

export interface ChatNoticeOption {
  label: string;
  cohort: number;
}

/** cohort: the regulation of the asker's cohort was used; cohort_unknown: it depends on the
 * cohort (choose yours); to_verify: a cited document's validity must still be confirmed. */
export interface ChatNotice {
  kind: "cohort" | "cohort_unknown" | "to_verify";
  text: string;
  cohort?: number;
  documentId?: string;
  options: ChatNoticeOption[];
}

export interface TicketDraftOption {
  requestType: string;
  label: string;
  unitName: string;
  confidential: boolean;
  /** Values read from the student's own words. */
  fields: Record<string, string>;
  /** Labels of the required fields the student still has to fill. */
  missingFields: string[];
}

/** A support request the student may review and send; the chatbot never creates it. */
export interface TicketDraft {
  reason: "request" | "personal" | "no_answer";
  /** Asked when the options belong to different units. */
  question?: string;
  note?: string;
  subject: string;
  body: string;
  options: TicketDraftOption[];
}

export interface AnswerDetails {
  status?: AnswerStatus;
  points: AnswerPoint[];
  documents: ChatDocumentCard[];
  notices: ChatNotice[];
  ticketDraft?: TicketDraft;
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
  status?: AnswerStatus;
  points?: AnswerPoint[];
  documents?: ChatDocumentCard[];
  notices?: ChatNotice[];
  ticketDraft?: TicketDraft;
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
