/**
 * Hands a support request drafted in the chat to the form (/candidate/support/new?draft=1).
 * It travels in sessionStorage, not in the URL: requests may be long or confidential, and URLs
 * end up in browser history and server logs. Relative imports for `node --test`.
 */

import type { TicketDraft, TicketDraftOption } from "../types/chat.ts";

const KEY = "epu_ticket_draft";
export const TICKET_DRAFT_HREF = "/candidate/support/new?draft=1";

export interface TicketFormDraft {
  requestType: string;
  subject: string;
  body: string;
  fields: Record<string, string>;
  conversationId?: string;
}

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): DraftStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null; // storage blocked by the browser
  }
}

export function toFormDraft(
  draft: TicketDraft,
  option: TicketDraftOption,
  conversationId?: string | null
): TicketFormDraft {
  return {
    requestType: option.requestType,
    subject: draft.subject,
    body: draft.body,
    fields: option.fields,
    conversationId: conversationId ?? undefined,
  };
}

export function saveTicketDraft(draft: TicketFormDraft, storage = browserStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Full or blocked storage: the form opens empty.
  }
}

export function readTicketDraft(storage = browserStorage()): TicketFormDraft | null {
  try {
    const value = JSON.parse(storage?.getItem(KEY) ?? "null") as Partial<TicketFormDraft> | null;
    if (!value || typeof value !== "object") return null;
    const { requestType, subject, body, conversationId } = value;
    if (typeof requestType !== "string" || typeof subject !== "string" || typeof body !== "string") {
      return null;
    }
    const fields = Object.fromEntries(
      Object.entries(value.fields ?? {}).filter((entry) => typeof entry[1] === "string")
    );
    return {
      requestType,
      subject,
      body,
      fields,
      conversationId: typeof conversationId === "string" ? conversationId : undefined,
    };
  } catch {
    return null;
  }
}

export function clearTicketDraft(storage = browserStorage()): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
