/**
 * Pure, reliable chat client response validation and safe error formatting.
 *
 * Follows Phase 1 Task 4 Section 8 & Task 4.1 (Frontend Trust Boundaries).
 * Guarantees that frontend failures never manufacture admissions claims,
 * fake tuition figures, or synthetic document citations.
 */

import type {
  AnswerDetails,
  AnswerPoint,
  AnswerStatus,
  ChatCitation,
  ChatDocumentCard,
  ChatMessage,
  ChatNotice,
  TicketDraft,
  TicketDraftOption,
  CitationProvenanceMetadata,
  DocumentValidity,
  ReasoningTrace,
  TurnTrace,
} from "../types/chat.ts";
import { parseTurnTrace } from "./chatFlowGraph.ts";
import { resolveReasoningTrace } from "./chatReasoning.ts";

export const SAFE_STATIC_ERROR_MESSAGE =
  "Hệ thống tư vấn hiện chưa thể xử lý yêu cầu. Vui lòng thử lại sau.";

export interface ParsedChatSuccess extends AnswerDetails {
  answer: string;
  citations: ChatCitation[];
  handover: boolean;
  intent?: string;
  confidence?: number;
  /** faq | rag | handover | unavailable */
  source?: string;
  /** Only for a turn saved in a conversation. */
  conversationTitle?: string;
  userMessageId?: string;
  messageId?: string;
  reasoning?: ReasoningTrace;
  /** Steps the pipeline really took (admin flow graph); absent when the API reported none. */
  trace?: TurnTrace;
}

/**
 * Approved document destination route prefixes for the official portal.
 * Arbitrary internal routes (e.g. /admin, /login, /candidate/profile, /api) are prohibited.
 */
export const APPROVED_DOCUMENT_PATH_PREFIXES = [
  "/post/",
  "/tuyensinh",
  "/candidate/documents",
  "/dao-tao/",
  "/page/",
  "/documents/",
  "/bieu-mau/",
] as const;

/**
 * Detects whether a URL or path exhibits directory traversal or canonicalization bypass patterns,
 * including raw ('..'), backslashes ('\'), null bytes, and single or recursive percent-encoded sequences
 * (such as %2e%2e, %252e%252e, %5c, %255c, %00, ..%2f, etc.).
 */
export function hasTraversalOrCanonicalizationBypass(raw: string): boolean {
  if (!raw || typeof raw !== "string") {
    return false;
  }

  // Raw checks
  if (raw.includes("..") || raw.includes("\\") || raw.includes("\0")) {
    return true;
  }

  // Encoded traversal pattern checks in lowercase
  const lower = raw.toLowerCase();
  if (
    lower.includes("%2e%2e") ||
    lower.includes("%2e.") ||
    lower.includes(".%2e") ||
    lower.includes("%5c") ||
    lower.includes("%00") ||
    lower.includes("%252e") ||
    lower.includes("%255c")
  ) {
    return true;
  }

  // Decoding checks: Single and recursive decoding to catch double encoding
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\0")) {
      return true;
    }
    if (decoded.includes("%")) {
      const doubleDecoded = decodeURIComponent(decoded);
      if (doubleDecoded.includes("..") || doubleDecoded.includes("\\") || doubleDecoded.includes("\0")) {
        return true;
      }
    }
  } catch {
    // Malformed percent-encoding is treated as invalid/bypass attempt
    return true;
  }

  return false;
}

/**
 * Validates URL syntax and rejects dangerous, malformed, or normalization-bypass destinations.
 *
 * Rejection criteria:
 * - Empty, whitespace, or newlines
 * - Backslashes ('\') used for URL normalization bypasses
 * - Protocol-relative URLs (starts with '//')
 * - Dangerous schemes (javascript:, data:, vbscript:, file:, blob:)
 * - Malformed URIs that throw on parsing
 */
export function isValidUrlSyntax(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") {
    return false;
  }

  // Reject all traversal or canonicalization bypass patterns immediately
  if (hasTraversalOrCanonicalizationBypass(rawUrl)) {
    return false;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return false;
  }

  // Reject protocol-relative URLs (starts with '//')
  if (trimmed.startsWith("//")) {
    return false;
  }

  // Reject dangerous protocols
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:") ||
    lower.startsWith("blob:")
  ) {
    return false;
  }

  // Relative URLs starting with single slash
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !trimmed.startsWith("/\\");
  }

  // Absolute URLs: parse and ensure protocol is strictly http: or https:
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL is safe for general client navigation (not necessarily an approved citation document).
 */
export function isAllowedNavigationUrl(rawUrl: string): boolean {
  if (!isValidUrlSyntax(rawUrl)) {
    return false;
  }

  const trimmed = rawUrl.trim();
  if (hasTraversalOrCanonicalizationBypass(trimmed)) {
    return false;
  }

  if (trimmed.startsWith("/")) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Verifies whether a destination URL belongs to the allowed admissions document navigation boundary.
 *
 * CRITICAL TRUST-BOUNDARY INVARIANT:
 * This function ONLY tests whether a URL is on the navigation allowlist.
 * It does NOT verify that a linked document has passed backend evidence/citation verification,
 * nor does it prove claim grounding.
 *
 * Requirements enforced:
 * 1. Syntax must be valid and free of traversal (raw or encoded, such as %2e%2e, %252e%252e, \).
 * 2. Relative links must match approved document route prefixes (/post/, /tuyensinh, etc.).
 *    Arbitrary internal routes (/admin, /login, /candidate/profile, /api/...) are rejected.
 * 3. External document links MUST use production-safe HTTPS. Plain HTTP is rejected.
 * 4. Localhost development exceptions (localhost, 127.0.0.1) NEVER authorize production links.
 * 5. External hostnames must strictly belong to official EPU or MOET domains.
 * 6. Ports must be standard (empty or 443).
 */
export function isAllowedDocumentDestination(rawUrl: string): boolean {
  if (!isValidUrlSyntax(rawUrl)) {
    return false;
  }

  const trimmed = rawUrl.trim();

  // Reject directory traversal and canonicalization bypasses
  if (hasTraversalOrCanonicalizationBypass(trimmed)) {
    return false;
  }

  // Relative routes check
  if (trimmed.startsWith("/")) {
    return APPROVED_DOCUMENT_PATH_PREFIXES.some((prefix) => {
      if (prefix.endsWith("/")) {
        return trimmed.startsWith(prefix);
      }
      return trimmed === prefix || trimmed.startsWith(`${prefix}/`);
    });
  }

  // Absolute URLs check
  try {
    const parsed = new URL(trimmed);

    // External document links MUST strictly use production-safe HTTPS
    if (parsed.protocol !== "https:") {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();

    // Prohibit localhost exceptions from authorizing production links
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".local")) {
      return false;
    }

    // Port must be standard (empty or 443)
    if (parsed.port && parsed.port !== "443") {
      return false;
    }

    // Path must also be free of traversal
    if (hasTraversalOrCanonicalizationBypass(parsed.pathname)) {
      return false;
    }

    // Verify official approved domain
    const isEpuDomain = hostname === "epu.edu.vn" || hostname.endsWith(".epu.edu.vn");
    const isMoetDomain = hostname === "moet.gov.vn" || hostname.endsWith(".moet.gov.vn");

    return isEpuDomain || isMoetDomain;
  } catch {
    return false;
  }
}

/**
 * Backward compatibility alias for destination allowlist.
 */
export const isApprovedDocumentDestination = isAllowedDocumentDestination;

/**
 * Preserves legacy verification contract for official provenance while enforcing
 * strict destination trust boundaries without localhost exceptions.
 */
export function isOfficialProvenanceUrl(rawUrl: string): boolean {
  return isAllowedDocumentDestination(rawUrl);
}

/**
 * Authoritative boundary: Checks if a citation record contains authentic backend contract verification.
 *
 * CRITICAL TRUST BOUNDARY (Phase 1):
 * In Phase 1, arbitrary JSON payloads from the chat API are untrusted inputs.
 * Plain JSON fields (such as record.provenance.status = "verified_backend"
 * or record.isVerifiedDestination = true) are self-asserted and CANNOT authorize
 * authoritative verification.
 *
 * This function fails closed for arbitrary untrusted payload objects.
 * Authoritative backend verification status is reserved for a future trusted integration boundary
 * and cannot be synthesized from ordinary response JSON.
 */
export function isBackendVerifiedCitation(_rawRecord?: unknown): boolean {
  // Ordinary response JSON cannot promote itself to verified in Phase 1.
  // Fails closed until a cryptographically verified or secure internal boundary is established.
  return false;
}

/**
 * Safely format and validate an individual citation record from backend response.
 *
 * Invariants:
 * 1. Omit citations lacking a valid title.
 * 2. Never default missing source to 'Trường Đại học Điện lực (EPU)'.
 * 3. Never default missing fileType to 'pdf'.
 * 4. Never manufacture fake page labels or file sizes.
 * 5. Reject malformed, dangerous, protocol-relative, or traversal-bypassed URLs.
 * 6. Separate destination allowlisting (isAllowedDestination) from verified citation provenance (provenanceStatus).
 *    Do NOT set isVerifiedDestination=true solely because the URL belongs to an approved domain.
 * 7. Never trust raw client-facing booleans from arbitrary API payloads.
 */
export function formatSafeCitation(
  raw: unknown,
  index: number
): ChatCitation | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const source = typeof record.source === "string" ? record.source.trim() : "";

  // Omit citation if title is missing
  if (!title) {
    return null;
  }

  // Safe URL verification & Destination Allowlist
  let safeUrl: string | undefined = undefined;
  let isAllowedDest = false;

  if (typeof record.url === "string" && record.url.trim()) {
    const rawUrl = record.url.trim();
    if (isValidUrlSyntax(rawUrl)) {
      safeUrl = rawUrl;
      isAllowedDest = isAllowedDocumentDestination(rawUrl);
    }
  }

  // Authoritative Provenance Verification Boundary (Phase 1 Fail-Closed)
  // INVARIANT 1: Matching an allowlisted URL does NOT make a citation verified.
  // INVARIANT 2: Raw client booleans (record.isVerifiedDestination) are NEVER trusted.
  // INVARIANT 3: Self-asserted JSON provenance metadata (record.provenance) is NEVER trusted as proof of verification.
  // Ordinary response JSON cannot synthesize or promote a citation to 'verified_backend'.
  const isAuthoritativeVerified = isBackendVerifiedCitation(record);

  // File type: strictly preserve authentic value, never default to pdf
  let fileType: "pdf" | "docx" | "url" | "web" | undefined = undefined;
  if (typeof record.fileType === "string") {
    const normalized = record.fileType.toLowerCase().trim();
    if (normalized === "pdf" || normalized === "docx" || normalized === "url" || normalized === "web") {
      fileType = normalized;
    }
  }

  const citationId =
    typeof record.id === "string" && record.id.trim()
      ? record.id.trim()
      : `cite-${index}`;

  // Fail-closed provenance determination:
  // - URL allowlisted: navigation permitted, but evidence remains unverified ('unverified_allowlisted').
  // - URL rejected / missing: citation destination is untrusted ('untrusted').
  // - Backend verified: reserved for future trusted integration boundary; never synthesized from ordinary JSON.
  const provenance: CitationProvenanceMetadata = isAuthoritativeVerified
    ? {
        status: "verified_backend",
        documentId: typeof (record.provenance as Record<string, unknown> | undefined)?.documentId === "string"
          ? (record.provenance as Record<string, unknown>).documentId as string
          : undefined,
        sourceTier: "official_epu",
      }
    : isAllowedDest
    ? { status: "unverified_allowlisted" }
    : { status: "untrusted" };

  return {
    id: citationId,
    title,
    source, // Preserves authentic source without defaulting to EPU
    url: safeUrl,
    fileType, // Undefined if omitted by backend; NEVER defaulted to 'pdf'
    page: typeof record.page === "string" && record.page.trim() ? record.page.trim() : undefined,
    fileSize: typeof record.fileSize === "string" && record.fileSize.trim() ? record.fileSize.trim() : undefined,
    // Retrieved passage shown in the source panel (plain text, length-capped).
    excerpt:
      typeof record.excerpt === "string" && record.excerpt.trim()
        ? record.excerpt.trim().slice(0, 4000)
        : undefined,
    relevanceScore:
      typeof record.relevance === "number" && Number.isFinite(record.relevance)
        ? Math.min(100, Math.max(0, Math.round(record.relevance)))
        : undefined,
    isVerifiedDestination: isAuthoritativeVerified, // Invariant: NEVER true solely from URL allowlist or raw boolean!
    isAllowedDestination: isAllowedDest,
    provenance,
    ...citationDetails(record),
  };
}

/**
 * Parse and validate backend chat response payload at the frontend boundary.
 * Throws an Error if payload is malformed, not an object, or lacks a valid answer string.
 */
export function parseChatResponse(
  data: unknown,
  question?: string
): ParsedChatSuccess {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid response: expected an object");
  }

  const record = data as Record<string, unknown>;

  if (typeof record.answer !== "string" || !record.answer.trim()) {
    throw new Error("Invalid response: missing or empty 'answer' field");
  }

  const answer = record.answer.trim();
  const handover = Boolean(record.handover);
  const intent = typeof record.intent === "string" ? record.intent : undefined;
  const confidence = typeof record.confidence === "number" ? record.confidence : undefined;

  const citations: ChatCitation[] = [];
  if (Array.isArray(record.citations)) {
    record.citations.forEach((c, idx) => {
      const formatted = formatSafeCitation(c, idx);
      if (formatted) {
        citations.push(formatted);
      }
    });
  }

  const rawToolCalls = Array.isArray(record.tool_calls)
    ? (record.tool_calls as Array<Record<string, unknown>>)
    : [];

  const toolCalls = rawToolCalls.map((tc) => ({
    id: typeof tc.id === "string" ? tc.id : undefined,
    name: typeof tc.name === "string" ? tc.name : "unknown_tool",
    arguments:
      (typeof tc.arguments === "object" && tc.arguments !== null) || typeof tc.arguments === "string"
        ? (tc.arguments as Record<string, unknown> | string)
        : undefined,
    result_summary: typeof tc.result_summary === "string" ? tc.result_summary : undefined,
  }));

  const reasoning = resolveReasoningTrace({
    intent,
    confidence,
    source: typeof record.source === "string" ? record.source : undefined,
    citations,
    answer,
    handover,
    routeDecision: typeof record.route_decision === "string" ? record.route_decision : undefined,
    routeConfidence: typeof record.route_confidence === "number" ? record.route_confidence : undefined,
    routeReason: typeof record.route_reason === "string" ? record.route_reason : undefined,
    latencyMs: typeof record.latency_ms === "number" ? record.latency_ms : undefined,
    toolCalls,
    question,
  });

  return {
    ...parseAnswerDetails(record),
    answer,
    citations,
    handover,
    intent,
    confidence,
    source: typeof record.source === "string" ? record.source : undefined,
    conversationTitle: typeof record.conversation_title === "string" ? record.conversation_title : undefined,
    userMessageId: typeof record.user_message_id === "string" ? record.user_message_id : undefined,
    messageId: typeof record.message_id === "string" ? record.message_id : undefined,
    reasoning,
    trace: parseTurnTrace(record, citations.length),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALIDITIES = new Set<DocumentValidity>(["in_force", "transitional", "to_verify", "superseded"]);
const STATUSES = new Set<AnswerStatus>([
  "answered",
  "not_found",
  "personal",
  "document_request",
  "out_of_scope",
  "clarify",
  "unavailable",
  "greeting",
]);
const DOC_TYPES = new Set(["regulation", "guide", "form"]);
const FILE_TYPES = new Set(["pdf", "docx", "doc", "pptx", "xlsx", "jpg", "jpeg", "png"]);

const cleanText = (value: unknown, max = 600): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;

const cleanInt = (value: unknown, min = 0, max = 100_000): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : undefined;

/** A document id the file API may be asked about (a UUID, nothing else). */
export const cleanDocumentId = (value: unknown): string | undefined =>
  typeof value === "string" && UUID.test(value) ? value.toLowerCase() : undefined;

const cleanValidity = (value: unknown): DocumentValidity | undefined =>
  typeof value === "string" && VALIDITIES.has(value as DocumentValidity) ? (value as DocumentValidity) : undefined;

/** The post a document was published with: only allowlisted (epu.edu.vn, HTTPS) links. */
const cleanPostUrl = (value: unknown): string | undefined => {
  const url = cleanText(value, 600);
  return url && isAllowedDocumentDestination(url) ? url : undefined;
};

const cleanFileType = (value: unknown): string | undefined => {
  const type = cleanText(value, 10)?.toLowerCase();
  return type && FILE_TYPES.has(type) ? type : undefined;
};

/** R3 fields of a citation (quote, document, pages, validity); unknown or unsafe values dropped. */
function citationDetails(record: Record<string, unknown>): Partial<ChatCitation> {
  const pages = Array.isArray(record.pages)
    ? record.pages.map((page) => cleanInt(page, 1, 5000)).filter((page): page is number => page !== undefined)
    : [];
  return {
    number: cleanInt(record.number, 1, 200),
    quote: cleanText(record.quote, 1200),
    documentId: cleanDocumentId(record.document_id),
    pages: pages.length ? pages.slice(0, 50) : undefined,
    sectionLabel: cleanText(record.section_label, 300),
    shortName: cleanText(record.short_name, 40),
    issuingNumber: cleanText(record.issuing_number, 60),
    issuedOn: cleanText(record.issued_on, 10),
    validity: cleanValidity(record.validity),
    validityNote: cleanText(record.validity_note, 600),
    postUrl: cleanPostUrl(record.source_url),
    originalFileType: cleanFileType(record.file_type),
    cohortFrom: cleanInt(record.cohort_from, 0, 99),
    cohortTo: cleanInt(record.cohort_to, 0, 99),
  };
}

function parsePoints(raw: unknown): AnswerPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      text: cleanText(item.text, 2000) ?? "",
      citations: Array.isArray(item.citations)
        ? item.citations.map((n) => cleanInt(n, 1, 200)).filter((n): n is number => n !== undefined)
        : [],
    }))
    .filter((point) => point.text);
}

function parseDocuments(raw: unknown): ChatDocumentCard[] {
  if (!Array.isArray(raw)) return [];
  const cards: ChatDocumentCard[] = [];
  for (const item of raw.slice(0, 10)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const documentId = cleanDocumentId(record.document_id);
    const title = cleanText(record.title, 300);
    if (!documentId || !title) continue;
    const docType = cleanText(record.doc_type, 20);
    cards.push({
      documentId,
      title,
      docType: docType && DOC_TYPES.has(docType) ? (docType as ChatDocumentCard["docType"]) : undefined,
      issuingNumber: cleanText(record.issuing_number, 60),
      issuedOn: cleanText(record.issued_on, 10),
      postedOn: cleanText(record.posted_on, 10),
      validity: cleanValidity(record.validity),
      validityNote: cleanText(record.validity_note, 600),
      postUrl: cleanPostUrl(record.source_url),
      fileType: cleanFileType(record.file_type),
    });
  }
  return cards;
}

function parseNotices(raw: unknown): ChatNotice[] {
  if (!Array.isArray(raw)) return [];
  const notices: ChatNotice[] = [];
  for (const item of raw.slice(0, 10)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const kind = record.kind;
    const text = cleanText(record.text, 800);
    if ((kind !== "cohort" && kind !== "cohort_unknown" && kind !== "to_verify") || !text) continue;
    const options = Array.isArray(record.options)
      ? record.options
          .filter((option): option is Record<string, unknown> => Boolean(option) && typeof option === "object")
          .map((option) => ({ label: cleanText(option.label, 80), cohort: cleanInt(option.cohort, 1, 99) }))
          .filter((option): option is { label: string; cohort: number } =>
            Boolean(option.label) && option.cohort !== undefined
          )
      : [];
    notices.push({
      kind,
      text,
      cohort: cleanInt(record.cohort, 0, 99),
      documentId: cleanDocumentId(record.document_id),
      options,
    });
  }
  return notices;
}

const REQUEST_TYPE = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;
const FIELD_KEY = /^[a-z][a-z0-9_]*$/;

/** The support request offered under an answer; undefined when it has no usable option. */
function parseTicketDraft(raw: unknown): TicketDraft | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const record = raw as Record<string, unknown>;
  const { reason } = record;
  const subject = cleanText(record.subject, 200);
  const body = cleanText(record.body, 5000);
  if ((reason !== "request" && reason !== "personal" && reason !== "no_answer") || !subject || !body) {
    return undefined;
  }
  const options: TicketDraftOption[] = [];
  for (const item of Array.isArray(record.options) ? record.options.slice(0, 5) : []) {
    if (!item || typeof item !== "object") continue;
    const option = item as Record<string, unknown>;
    const requestType = cleanText(option.request_type, 80);
    const label = cleanText(option.label, 200);
    const unitName = cleanText(option.unit_name, 120);
    if (!requestType || !REQUEST_TYPE.test(requestType) || !label || !unitName) continue;
    const fields: Record<string, string> = {};
    for (const [key, value] of Object.entries((option.fields as object | null) ?? {})) {
      const text = typeof value === "number" ? String(value) : cleanText(value, 2000);
      if (FIELD_KEY.test(key) && text) fields[key] = text;
    }
    options.push({
      requestType,
      label,
      unitName,
      confidential: option.confidential === true,
      fields,
      missingFields: (Array.isArray(option.missing_fields) ? option.missing_fields : [])
        .map((name) => cleanText(name, 120))
        .filter((name): name is string => Boolean(name))
        .slice(0, 10),
    });
  }
  if (!options.length) return undefined;
  return {
    reason,
    question: cleanText(record.question, 300),
    note: cleanText(record.note, 600),
    subject,
    body,
    options,
  };
}

/** status, points, documents, notices and ticket draft of an answer (POST /chat or a saved message). */
export function parseAnswerDetails(record: Record<string, unknown>): AnswerDetails {
  const status = typeof record.status === "string" && STATUSES.has(record.status as AnswerStatus)
    ? (record.status as AnswerStatus)
    : undefined;
  return {
    status,
    points: parsePoints(record.points),
    documents: parseDocuments(record.documents),
    notices: parseNotices(record.notices),
    ticketDraft: parseTicketDraft(record.ticket_draft),
  };
}

/**
 * Generate a static, non-factual error assistant message in Vietnamese.
 * Invariant: Never contains admissions facts, citations, extraSources, or fake links.
 */
export function createSafeErrorAssistantMessage(
  customErrorText?: string,
  idSuffix?: string
): ChatMessage {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;

  return {
    id: `msg-error-${idSuffix || Date.now()}`,
    role: "assistant",
    content: customErrorText || SAFE_STATIC_ERROR_MESSAGE,
    timestamp: timeStr,
    citations: undefined,
    extraSources: undefined,
    chips: undefined,
    feedback: null,
  };
}
