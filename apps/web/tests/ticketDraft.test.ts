import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAnswerDetails } from "../src/lib/chatClient.ts";
import { clearTicketDraft, readTicketDraft, saveTicketDraft, toFormDraft } from "../src/lib/ticketDraft.ts";

const api = {
  reason: "request",
  question: null,
  note: null,
  subject: "Em bị mất thẻ sinh viên",
  body: "Em bị mất thẻ sinh viên",
  options: [
    {
      request_type: "ctsv.the_sinh_vien",
      label: "Cấp mới, cấp lại thẻ sinh viên",
      unit_code: "ctsv",
      unit_name: "Công tác sinh viên",
      confidential: false,
      fields: { ly_do: "Mất thẻ", "bad key": "x" },
      missing_fields: [],
    },
    { request_type: "../admin", label: "x", unit_name: "y" },
  ],
};

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("ticket draft", () => {
  it("keeps only well-formed options and fields", () => {
    const draft = parseAnswerDetails({ ticket_draft: api }).ticketDraft;
    assert.equal(draft?.options.length, 1);
    assert.deepEqual(draft?.options[0].fields, { ly_do: "Mất thẻ" });
  });

  it("drops a draft without options, and older messages have none", () => {
    assert.equal(parseAnswerDetails({ ticket_draft: { ...api, options: [] } }).ticketDraft, undefined);
    assert.equal(parseAnswerDetails({ ticket_draft: { ...api, reason: "x" } }).ticketDraft, undefined);
    assert.equal(parseAnswerDetails({}).ticketDraft, undefined);
  });

  it("reaches the form through storage and is cleared after sending", () => {
    const storage = memoryStorage();
    const draft = parseAnswerDetails({ ticket_draft: api }).ticketDraft!;
    saveTicketDraft(toFormDraft(draft, draft.options[0], "c1"), storage);
    const read = readTicketDraft(storage);
    assert.equal(read?.requestType, "ctsv.the_sinh_vien");
    assert.equal(read?.conversationId, "c1");
    assert.deepEqual(read?.fields, { ly_do: "Mất thẻ" });
    clearTicketDraft(storage);
    assert.equal(readTicketDraft(storage), null);
  });

  it("ignores broken storage content", () => {
    const storage = memoryStorage();
    storage.setItem("epu_ticket_draft", "{oops");
    assert.equal(readTicketDraft(storage), null);
  });
});
