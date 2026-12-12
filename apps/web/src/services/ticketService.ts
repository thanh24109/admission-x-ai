/**
 * Support ticket API client (/api/v1/tickets for students, /api/v1/staff/tickets for staff).
 *
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's Vietnamese
 * message (ticket_not_found, ticket_invalid, ticket_state, attachment errors…).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import {
  toCatalog,
  toNotification,
  toStaffStats,
  toTicketDetail,
  toTicketPage,
} from "../lib/tickets.ts";
import type {
  ApiCatalog,
  ApiNotificationList,
  ApiStaffStats,
  ApiTicketDetail,
  ApiTicketPage,
  StaffAction,
  StaffStats,
  TicketCatalog,
  TicketDetail,
  TicketNotification,
  TicketPage,
  TicketPriority,
} from "../lib/tickets.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const STUDENT = "/api/v1/tickets";
const STAFF = "/api/v1/staff/tickets";

export interface NewTicketPayload {
  requestType: string;
  subject: string;
  body: string;
  fields: Record<string, unknown>;
  idempotencyKey: string;
  conversationId?: string;
  origin?: "form" | "chatbot";
}

export interface StaffQueueFilter {
  status?: string;
  unit?: string;
  requestType?: string;
  assigned?: "me" | "unassigned";
  overdue?: boolean;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface TicketService {
  catalog(): Promise<TicketCatalog>;
  // Student
  create(payload: NewTicketPayload): Promise<TicketDetail>;
  listMine(options?: { status?: string; page?: number; pageSize?: number }): Promise<TicketPage>;
  getMine(id: string): Promise<TicketDetail>;
  reply(id: string, body: string): Promise<TicketDetail>;
  close(id: string, satisfaction?: number): Promise<TicketDetail>;
  cancel(id: string): Promise<TicketDetail>;
  attach(id: string, file: File): Promise<void>;
  downloadUrl(id: string, attachmentId: string): Promise<string>;
  notifications(): Promise<{ items: TicketNotification[]; unread: number }>;
  markNotificationsRead(): Promise<void>;
  // Staff
  queue(filter?: StaffQueueFilter): Promise<TicketPage>;
  stats(): Promise<StaffStats>;
  getStaff(id: string): Promise<TicketDetail>;
  take(id: string): Promise<TicketDetail>;
  write(id: string, body: string, action: StaffAction): Promise<TicketDetail>;
  forward(id: string, unitCode: string, reason: string): Promise<TicketDetail>;
  update(id: string, changes: { priority?: TicketPriority; requestType?: string }): Promise<TicketDetail>;
  staffAttach(id: string, file: File): Promise<void>;
  staffDownloadUrl(id: string, attachmentId: string): Promise<string>;
}

export function createTicketService(authFetch: AuthFetch): TicketService {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      // JSON bodies get a Content-Type; FormData sets its own multipart boundary.
      const isJson = typeof init.body === "string";
      response = await authFetch(path, {
        ...init,
        headers: isJson ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  const detail = async (path: string, init?: RequestInit) =>
    toTicketDetail(await request<ApiTicketDetail>(path, init));

  const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

  const upload = async (path: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    await request<unknown>(path, { method: "POST", body: form });
  };

  return {
    async catalog() {
      return toCatalog(await request<ApiCatalog>(`${STUDENT}/catalog`));
    },

    create(payload) {
      return detail(
        STUDENT,
        post({
          request_type: payload.requestType,
          subject: payload.subject.trim(),
          body: payload.body.trim(),
          fields: payload.fields,
          idempotency_key: payload.idempotencyKey,
          conversation_id: payload.conversationId ?? null,
          origin: payload.origin ?? "form",
        })
      );
    },

    async listMine(options = {}) {
      const params = new URLSearchParams();
      if (options.status) params.set("status", options.status);
      if (options.page) params.set("page", String(options.page));
      if (options.pageSize) params.set("page_size", String(options.pageSize));
      const query = params.toString();
      return toTicketPage(await request<ApiTicketPage>(query ? `${STUDENT}?${query}` : STUDENT));
    },

    getMine: (id) => detail(`${STUDENT}/${id}`),
    reply: (id, body) => detail(`${STUDENT}/${id}/messages`, post({ body: body.trim() })),
    close: (id, satisfaction) =>
      detail(`${STUDENT}/${id}/close`, post({ satisfaction: satisfaction ?? null })),
    cancel: (id) => detail(`${STUDENT}/${id}/cancel`, { method: "POST" }),
    attach: (id, file) => upload(`${STUDENT}/${id}/attachments`, file),

    async downloadUrl(id, attachmentId) {
      return (
        await request<{ url: string }>(`${STUDENT}/${id}/attachments/${attachmentId}/download`)
      ).url;
    },

    async notifications() {
      const data = await request<ApiNotificationList>(`${STUDENT}/notifications`);
      return { items: data.items.map(toNotification), unread: data.unread };
    },

    async markNotificationsRead() {
      await request<void>(`${STUDENT}/notifications/read`, { method: "POST" });
    },

    async queue(filter = {}) {
      const params = new URLSearchParams();
      params.set("status", filter.status ?? "active");
      if (filter.unit) params.set("unit", filter.unit);
      if (filter.requestType) params.set("request_type", filter.requestType);
      if (filter.assigned) params.set("assigned", filter.assigned);
      if (filter.overdue) params.set("overdue", "true");
      if (filter.q?.trim()) params.set("q", filter.q.trim());
      if (filter.page) params.set("page", String(filter.page));
      if (filter.pageSize) params.set("page_size", String(filter.pageSize));
      return toTicketPage(await request<ApiTicketPage>(`${STAFF}?${params}`));
    },

    async stats() {
      return toStaffStats(await request<ApiStaffStats>(`${STAFF}/stats`));
    },

    getStaff: (id) => detail(`${STAFF}/${id}`),
    take: (id) => detail(`${STAFF}/${id}/assign`, { method: "POST" }),
    write: (id, body, action) => detail(`${STAFF}/${id}/messages`, post({ body: body.trim(), action })),
    forward: (id, unitCode, reason) =>
      detail(`${STAFF}/${id}/forward`, post({ unit_code: unitCode, reason: reason.trim() })),
    update: (id, changes) =>
      detail(`${STAFF}/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...(changes.priority ? { priority: changes.priority } : {}),
          ...(changes.requestType ? { request_type: changes.requestType } : {}),
        }),
      }),
    staffAttach: (id, file) => upload(`${STAFF}/${id}/attachments`, file),

    async staffDownloadUrl(id, attachmentId) {
      return (await request<{ url: string }>(`${STAFF}/${id}/attachments/${attachmentId}/download`))
        .url;
    },
  };
}
