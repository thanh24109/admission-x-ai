/**
 * Support tickets (docs/tickets/PLAN.md): API shapes ↔ UI shapes, labels, SLA text and the
 * dynamic form checks of a request type (the server checks the same rules again).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

// --- API shapes (apps/api/app/schemas/tickets.py) ---------------------------------------------

export interface ApiCatalogField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "date" | "select";
  required: boolean;
  options: string[];
  placeholder: string | null;
  min: number | null;
  max: number | null;
}

export interface ApiCatalogType {
  id: string;
  unit: string;
  kind: TicketKind;
  label: string;
  description: string;
  sla_hours: number;
  fields: ApiCatalogField[];
}

export interface ApiCatalog {
  units: { code: string; name: string; description: string }[];
  types: ApiCatalogType[];
  max_attachments: number;
  max_attachment_bytes: number;
  attachment_types: string[];
}

export interface ApiPerson {
  id: string;
  full_name: string;
  email?: string | null;
  code?: string | null;
  class_name?: string | null;
  department?: string | null;
}

export interface ApiTicketSummary {
  id: string;
  code: string;
  subject: string;
  request_type: string;
  request_type_label: string;
  unit_code: string;
  unit_name: string;
  kind: TicketKind;
  priority: TicketPriority;
  confidential: boolean;
  status: TicketStatus;
  origin: string;
  sla_due_at: string;
  overdue: boolean;
  created_at: string;
  updated_at: string;
  last_activity_at: string;
  unread?: boolean;
  student?: ApiPerson | null;
  assignee?: ApiPerson | null;
}

export interface ApiTicketDetail extends ApiTicketSummary {
  body: string;
  fields: Record<string, unknown>;
  field_labels: Record<string, string>;
  conversation_id: string | null;
  satisfaction: number | null;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  messages: {
    id: string;
    author: ApiPerson | null;
    author_role: "student" | "staff" | "system";
    body: string;
    is_internal: boolean;
    created_at: string;
  }[];
  attachments: {
    id: string;
    file_name: string;
    content_type: string;
    size_bytes: number;
    message_id: string | null;
    uploaded_by: string | null;
    created_at: string;
  }[];
  events: {
    id: string;
    actor: ApiPerson | null;
    event: string;
    data: Record<string, unknown>;
    created_at: string;
  }[];
  context?: Record<string, unknown> | null;
  can_act?: boolean;
}

export interface ApiTicketPage {
  items: ApiTicketSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface ApiStaffStats {
  units: string[];
  by_status: Record<string, number>;
  overdue: number;
  unassigned: number;
  mine: number;
}

export interface ApiNotification {
  id: string;
  ticket_id: string;
  ticket_code: string;
  ticket_subject: string;
  event: string;
  message: string;
  created_at: string;
  read: boolean;
}

export interface ApiNotificationList {
  items: ApiNotification[];
  unread: number;
}

// --- UI shapes --------------------------------------------------------------------------------

export type TicketStatus =
  | "open"
  | "in_progress"
  | "waiting_student"
  | "answered"
  | "closed"
  | "cancelled";
export type TicketKind = "inquiry" | "request" | "incident" | "confidential";
export type TicketPriority = "low" | "normal" | "high";
export type StaffAction = "reply" | "request_info" | "note";

export interface CatalogField {
  key: string;
  label: string;
  type: ApiCatalogField["type"];
  required: boolean;
  options: string[];
  placeholder?: string;
  min?: number;
  max?: number;
}

export interface RequestType {
  id: string;
  unit: string;
  kind: TicketKind;
  label: string;
  description: string;
  slaHours: number;
  fields: CatalogField[];
}

export interface SupportUnit {
  code: string;
  name: string;
  description: string;
}

export interface TicketCatalog {
  units: SupportUnit[];
  types: RequestType[];
  maxAttachments: number;
  maxAttachmentBytes: number;
  attachmentTypes: string[];
}

export interface Person {
  id: string;
  name: string;
  email?: string;
  code?: string;
  className?: string;
  department?: string;
}

export interface TicketSummary {
  id: string;
  code: string;
  subject: string;
  requestType: string;
  requestTypeLabel: string;
  unitCode: string;
  unitName: string;
  kind: TicketKind;
  priority: TicketPriority;
  confidential: boolean;
  status: TicketStatus;
  origin: string;
  slaDueAt: string;
  overdue: boolean;
  createdAt: string;
  updatedAt: string;
  unread: boolean;
  student?: Person;
  assignee?: Person;
}

export interface TicketMessage {
  id: string;
  author?: Person;
  authorRole: "student" | "staff" | "system";
  body: string;
  internal: boolean;
  createdAt: string;
}

export interface TicketAttachment {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy?: string;
  createdAt: string;
}

export interface TicketEventItem {
  id: string;
  actor?: Person;
  event: string;
  data: Record<string, unknown>;
  createdAt: string;
}

export interface TicketDetail extends TicketSummary {
  body: string;
  fields: { key: string; label: string; value: string }[];
  conversationId?: string;
  satisfaction?: number;
  firstResponseAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  messages: TicketMessage[];
  attachments: TicketAttachment[];
  events: TicketEventItem[];
  canAct: boolean;
}

export interface TicketPage {
  items: TicketSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StaffStats {
  units: string[];
  byStatus: Record<string, number>;
  overdue: number;
  unassigned: number;
  mine: number;
}

export interface TicketNotification {
  id: string;
  ticketId: string;
  ticketCode: string;
  ticketSubject: string;
  event: string;
  message: string;
  createdAt: string;
  read: boolean;
}

// --- Mapping ----------------------------------------------------------------------------------

function toPerson(api: ApiPerson | null | undefined): Person | undefined {
  if (!api) return undefined;
  return {
    id: api.id,
    name: api.full_name,
    email: api.email ?? undefined,
    code: api.code ?? undefined,
    className: api.class_name ?? undefined,
    department: api.department ?? undefined,
  };
}

export function toCatalog(api: ApiCatalog): TicketCatalog {
  return {
    units: api.units.map((u) => ({ code: u.code, name: u.name, description: u.description })),
    types: api.types.map((t) => ({
      id: t.id,
      unit: t.unit,
      kind: t.kind,
      label: t.label,
      description: t.description,
      slaHours: t.sla_hours,
      fields: t.fields.map((f) => ({
        key: f.key,
        label: f.label,
        type: f.type,
        required: f.required,
        options: f.options ?? [],
        placeholder: f.placeholder ?? undefined,
        min: f.min ?? undefined,
        max: f.max ?? undefined,
      })),
    })),
    maxAttachments: api.max_attachments,
    maxAttachmentBytes: api.max_attachment_bytes,
    attachmentTypes: api.attachment_types,
  };
}

export function toTicketSummary(api: ApiTicketSummary): TicketSummary {
  return {
    id: api.id,
    code: api.code,
    subject: api.subject,
    requestType: api.request_type,
    requestTypeLabel: api.request_type_label,
    unitCode: api.unit_code,
    unitName: api.unit_name,
    kind: api.kind,
    priority: api.priority,
    confidential: api.confidential,
    status: api.status,
    origin: api.origin,
    slaDueAt: api.sla_due_at,
    overdue: api.overdue,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    unread: Boolean(api.unread),
    student: toPerson(api.student),
    assignee: toPerson(api.assignee),
  };
}

function fieldText(value: unknown): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  return value == null ? "" : String(value);
}

export function toTicketDetail(api: ApiTicketDetail): TicketDetail {
  const keys = [
    ...Object.keys(api.field_labels).filter((k) => k in api.fields),
    ...Object.keys(api.fields).filter((k) => !(k in api.field_labels)),
  ];
  return {
    ...toTicketSummary(api),
    body: api.body,
    fields: keys.map((key) => ({
      key,
      label: api.field_labels[key] ?? key,
      value: fieldText(api.fields[key]),
    })),
    conversationId: api.conversation_id ?? undefined,
    satisfaction: api.satisfaction ?? undefined,
    firstResponseAt: api.first_response_at ?? undefined,
    resolvedAt: api.resolved_at ?? undefined,
    closedAt: api.closed_at ?? undefined,
    messages: api.messages.map((m) => ({
      id: m.id,
      author: toPerson(m.author),
      authorRole: m.author_role,
      body: m.body,
      internal: m.is_internal,
      createdAt: m.created_at,
    })),
    attachments: api.attachments.map((a) => ({
      id: a.id,
      fileName: a.file_name,
      contentType: a.content_type,
      sizeBytes: a.size_bytes,
      uploadedBy: a.uploaded_by ?? undefined,
      createdAt: a.created_at,
    })),
    events: api.events.map((e) => ({
      id: e.id,
      actor: toPerson(e.actor),
      event: e.event,
      data: e.data ?? {},
      createdAt: e.created_at,
    })),
    canAct: Boolean(api.can_act),
  };
}

export function toTicketPage(api: ApiTicketPage): TicketPage {
  return {
    items: api.items.map(toTicketSummary),
    total: api.total,
    page: api.page,
    pageSize: api.page_size,
  };
}

export function toStaffStats(api: ApiStaffStats): StaffStats {
  return {
    units: api.units,
    byStatus: api.by_status,
    overdue: api.overdue,
    unassigned: api.unassigned,
    mine: api.mine,
  };
}

export function toNotification(api: ApiNotification): TicketNotification {
  return {
    id: api.id,
    ticketId: api.ticket_id,
    ticketCode: api.ticket_code,
    ticketSubject: api.ticket_subject,
    event: api.event,
    message: api.message,
    createdAt: api.created_at,
    read: api.read,
  };
}

// --- Labels -----------------------------------------------------------------------------------

export type Tone = "blue" | "amber" | "violet" | "emerald" | "slate" | "rose";

const STATUS: Record<TicketStatus, { student: string; staff: string; tone: Tone }> = {
  open: { student: "Đã gửi", staff: "Mới", tone: "blue" },
  in_progress: { student: "Đang xử lý", staff: "Đang xử lý", tone: "amber" },
  waiting_student: { student: "Cần bạn bổ sung", staff: "Chờ SV bổ sung", tone: "violet" },
  answered: { student: "Đã trả lời", staff: "Đã trả lời", tone: "emerald" },
  closed: { student: "Đã đóng", staff: "Đã đóng", tone: "slate" },
  cancelled: { student: "Đã hủy", staff: "SV đã hủy", tone: "slate" },
};

export type Viewer = "student" | "staff";

export function statusLabel(status: TicketStatus, viewer: Viewer = "student"): string {
  return STATUS[status]?.[viewer] ?? status;
}

export function statusTone(status: TicketStatus): Tone {
  return STATUS[status]?.tone ?? "slate";
}

export const KIND_LABELS: Record<TicketKind, string> = {
  inquiry: "Hỏi đáp",
  request: "Yêu cầu",
  incident: "Sự cố",
  confidential: "Bảo mật",
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Thấp",
  normal: "Bình thường",
  high: "Cao",
};

export const STAFF_STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "active", label: "Đang mở" },
  { value: "open", label: "Mới" },
  { value: "in_progress", label: "Đang xử lý" },
  { value: "waiting_student", label: "Chờ SV bổ sung" },
  { value: "answered", label: "Đã trả lời" },
  { value: "closed", label: "Đã đóng" },
  { value: "cancelled", label: "SV đã hủy" },
];

/** Statuses after which nothing more happens on the ticket. */
export function isFinished(status: TicketStatus): boolean {
  return status === "closed" || status === "cancelled";
}

export function canStudentCancel(status: TicketStatus): boolean {
  return status === "open" || status === "in_progress" || status === "waiting_student";
}

/**
 * Events worth a line in the history. Status changes that a reply, a request for information
 * or a student message already explain are left out.
 */
export function timelineEvents(events: TicketEventItem[]): TicketEventItem[] {
  return events.filter((event) => {
    if (event.event !== "status_changed") return true;
    const data = event.data;
    if (data.auto || data.changes) return true;
    return data.to === "closed" || data.to === "cancelled";
  });
}

/** One line for the ticket's history. Staff names are shown to students as "Cán bộ". */
export function describeEvent(
  event: TicketEventItem,
  units: Record<string, string>,
  viewer: Viewer
): string {
  const who = event.actor?.name ?? (viewer === "student" ? "Hệ thống" : "Hệ thống");
  const data = event.data;
  const unit = (code: unknown) => (typeof code === "string" ? units[code] ?? code : "");
  switch (event.event) {
    case "created":
      return viewer === "student" ? "Bạn đã gửi yêu cầu" : `${who} gửi yêu cầu`;
    case "assigned":
      return viewer === "student" ? "Cán bộ đã tiếp nhận" : `${who} nhận xử lý`;
    case "forwarded":
      return `Chuyển từ ${unit(data.from)} sang ${unit(data.to)}${
        typeof data.reason === "string" && data.reason ? `: ${data.reason}` : ""
      }`;
    case "replied":
      return viewer === "student" ? "Cán bộ đã trả lời" : `${who} trả lời sinh viên`;
    case "info_requested":
      return viewer === "student" ? "Cán bộ đề nghị bổ sung thông tin" : `${who} đề nghị SV bổ sung`;
    case "student_replied":
      return viewer === "student" ? "Bạn đã gửi thêm thông tin" : "Sinh viên gửi thêm thông tin";
    case "note_added":
      return `${who} thêm ghi chú nội bộ`;
    case "attachment_added":
      return `Đính kèm ${typeof data.file_name === "string" ? data.file_name : "tệp"}`;
    case "status_changed": {
      if (data.auto) return "Tự đóng vì không có phản hồi";
      if (data.changes) return `${who} cập nhật phân loại`;
      const to = data.to as TicketStatus | undefined;
      if (to === "closed") return viewer === "student" ? "Đã xác nhận giải quyết" : "Sinh viên xác nhận đã giải quyết";
      if (to === "cancelled") return viewer === "student" ? "Bạn đã hủy yêu cầu" : "Sinh viên hủy yêu cầu";
      return to ? `Chuyển trạng thái: ${statusLabel(to, viewer)}` : "Cập nhật trạng thái";
    }
    default:
      return "Cập nhật";
  }
}

// --- Time -------------------------------------------------------------------------------------

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : isoDate;
}

/** "5 phút trước", "3 giờ trước", "2 ngày trước"; the full date after a week. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const diff = now.getTime() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return formatDateTime(iso);
}

function spell(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.floor(ms / 60_000))} phút`;
  if (hours < 48) return `${hours} giờ`;
  return `${Math.floor(hours / 24)} ngày`;
}

/** Deadline text for open work, or null when the clock does not run (waiting, answered, done). */
export function slaText(
  ticket: Pick<TicketSummary, "status" | "slaDueAt">,
  now: Date = new Date()
): { text: string; overdue: boolean } | null {
  if (ticket.status !== "open" && ticket.status !== "in_progress") return null;
  const left = new Date(ticket.slaDueAt).getTime() - now.getTime();
  if (left < 0) return { text: `Quá hạn ${spell(-left)}`, overdue: true };
  return { text: `Còn ${spell(left)}`, overdue: false };
}

// --- Form -------------------------------------------------------------------------------------

export const SUBJECT_MIN = 5;
export const SUBJECT_MAX = 200;
export const BODY_MIN = 10;
export const BODY_MAX = 5000;

export interface TicketFormValues {
  requestType: string;
  subject: string;
  body: string;
  fields: Record<string, string>;
}

/** Errors keyed by "requestType", "subject", "body" or "field:<key>"; empty when valid. */
export function validateTicketForm(
  values: TicketFormValues,
  type: RequestType | undefined
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!type) errors.requestType = "Hãy chọn loại yêu cầu.";
  const subject = values.subject.trim();
  if (subject.length < SUBJECT_MIN) errors.subject = `Tiêu đề cần ít nhất ${SUBJECT_MIN} ký tự.`;
  else if (subject.length > SUBJECT_MAX) errors.subject = `Tiêu đề tối đa ${SUBJECT_MAX} ký tự.`;
  const body = values.body.trim();
  if (body.length < BODY_MIN) errors.body = `Nội dung cần ít nhất ${BODY_MIN} ký tự.`;
  else if (body.length > BODY_MAX) errors.body = `Nội dung tối đa ${BODY_MAX} ký tự.`;
  for (const field of type?.fields ?? []) {
    const raw = (values.fields[field.key] ?? "").trim();
    if (!raw) {
      if (field.required) errors[`field:${field.key}`] = `Cần nhập ${field.label.toLowerCase()}.`;
      continue;
    }
    if (field.type === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n)) errors[`field:${field.key}`] = `${field.label} phải là số.`;
      else if ((field.min != null && n < field.min) || (field.max != null && n > field.max))
        errors[`field:${field.key}`] = `${field.label} nằm ngoài khoảng cho phép.`;
    } else if (field.type === "select" && !field.options.includes(raw)) {
      errors[`field:${field.key}`] = `Hãy chọn ${field.label.toLowerCase()}.`;
    }
  }
  return errors;
}

/** The values to send: only the type's fields, numbers as numbers, blanks left out. */
export function fieldsPayload(type: RequestType, values: Record<string, string>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of type.fields) {
    const raw = (values[field.key] ?? "").trim();
    if (!raw) continue;
    payload[field.key] = field.type === "number" ? Number(raw) : raw;
  }
  return payload;
}

export function attachmentProblem(
  file: { name: string; size: number },
  catalog: Pick<TicketCatalog, "attachmentTypes" | "maxAttachmentBytes">
): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!catalog.attachmentTypes.includes(ext)) return "Chỉ nhận tệp PDF, JPG hoặc PNG.";
  if (file.size > catalog.maxAttachmentBytes)
    return `Tệp vượt quá ${formatBytes(catalog.maxAttachmentBytes)}.`;
  if (file.size === 0) return "Tệp rỗng.";
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export function newIdempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
