import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  attachmentProblem,
  canStudentCancel,
  describeEvent,
  fieldsPayload,
  slaText,
  statusLabel,
  timelineEvents,
  toTicketDetail,
  validateTicketForm,
} from "../src/lib/tickets.ts";
import type { ApiTicketDetail, RequestType, TicketEventItem } from "../src/lib/tickets.ts";
import { createTicketService } from "../src/services/ticketService.ts";

const type: RequestType = {
  id: "hoc_vu.bao_luu",
  unit: "hoc_vu",
  kind: "request",
  label: "Bảo lưu",
  description: "",
  slaHours: 48,
  fields: [
    { key: "hoc_ky", label: "Học kỳ", type: "select", required: true, options: ["HK1", "HK2"] },
    { key: "so_tin_chi", label: "Số tín chỉ", type: "number", required: false, options: [], min: 1, max: 30 },
    { key: "ghi_chu", label: "Ghi chú", type: "text", required: false, options: [] },
  ],
};

const valid = {
  requestType: type.id,
  subject: "Xin bảo lưu kết quả",
  body: "Em muốn bảo lưu kết quả học tập kỳ này.",
  fields: { hoc_ky: "HK1" },
};

describe("ticket form", () => {
  it("accepts a complete form", () => {
    assert.deepEqual(validateTicketForm(valid, type), {});
  });

  it("flags short text, missing type and required fields", () => {
    const errors = validateTicketForm(
      { requestType: "", subject: "Hi", body: "ngắn", fields: {} },
      undefined
    );
    assert.ok(errors.requestType && errors.subject && errors.body);
    assert.ok(validateTicketForm({ ...valid, fields: {} }, type)["field:hoc_ky"]);
  });

  it("checks select options and number ranges", () => {
    const errors = validateTicketForm(
      { ...valid, fields: { hoc_ky: "HK9", so_tin_chi: "99" } },
      type
    );
    assert.ok(errors["field:hoc_ky"]);
    assert.ok(errors["field:so_tin_chi"]);
    assert.ok(validateTicketForm({ ...valid, fields: { hoc_ky: "HK1", so_tin_chi: "abc" } }, type)["field:so_tin_chi"]);
  });

  it("sends only the type's fields, numbers as numbers, blanks left out", () => {
    assert.deepEqual(
      fieldsPayload(type, { hoc_ky: "HK2", so_tin_chi: " 12 ", ghi_chu: "  ", other: "x" }),
      { hoc_ky: "HK2", so_tin_chi: 12 }
    );
  });

  it("refuses attachments of the wrong type or size before upload", () => {
    const catalog = { attachmentTypes: ["jpeg", "jpg", "pdf", "png"], maxAttachmentBytes: 10 * 1024 * 1024 };
    assert.equal(attachmentProblem({ name: "don.PDF", size: 1000 }, catalog), null);
    assert.ok(attachmentProblem({ name: "virus.exe", size: 1000 }, catalog));
    assert.ok(attachmentProblem({ name: "scan.png", size: 11 * 1024 * 1024 }, catalog));
    assert.ok(attachmentProblem({ name: "empty.jpg", size: 0 }, catalog));
  });
});

describe("ticket status and SLA", () => {
  const now = new Date("2026-12-12T10:00:00Z");

  it("labels statuses for each side", () => {
    assert.equal(statusLabel("waiting_student", "student"), "Cần bạn bổ sung");
    assert.equal(statusLabel("waiting_student", "staff"), "Chờ SV bổ sung");
  });

  it("runs the SLA clock only while staff have work to do", () => {
    assert.deepEqual(slaText({ status: "open", slaDueAt: "2026-12-12T15:30:00Z" }, now), {
      text: "Còn 5 giờ",
      overdue: false,
    });
    assert.deepEqual(slaText({ status: "in_progress", slaDueAt: "2026-12-10T10:00:00Z" }, now), {
      text: "Quá hạn 2 ngày",
      overdue: true,
    });
    assert.equal(slaText({ status: "waiting_student", slaDueAt: "2026-12-10T10:00:00Z" }, now), null);
    assert.equal(slaText({ status: "answered", slaDueAt: "2026-12-10T10:00:00Z" }, now), null);
  });

  it("lets students cancel only before an answer", () => {
    assert.ok(canStudentCancel("open"));
    assert.ok(canStudentCancel("waiting_student"));
    assert.ok(!canStudentCancel("answered"));
    assert.ok(!canStudentCancel("closed"));
  });
});

describe("ticket history", () => {
  const event = (name: string, data: Record<string, unknown> = {}, actor = "Cô Lan"): TicketEventItem => ({
    id: name + JSON.stringify(data),
    event: name,
    data,
    actor: { id: "u1", name: actor },
    createdAt: "2026-12-12T10:00:00Z",
  });

  it("hides status changes a reply already explains", () => {
    const kept = timelineEvents([
      event("replied"),
      event("status_changed", { from: "in_progress", to: "answered" }),
      event("status_changed", { from: "answered", to: "closed", auto: true }),
      event("status_changed", { changes: { priority: { from: "normal", to: "high" } } }),
    ]);
    assert.deepEqual(
      kept.map((e) => e.event),
      ["replied", "status_changed", "status_changed"]
    );
  });

  it("never names staff to students and names units on a forward", () => {
    const units = { hoc_vu: "Phòng Đào tạo", ctsv: "Phòng CTSV" };
    assert.equal(describeEvent(event("assigned"), units, "student"), "Cán bộ đã tiếp nhận");
    assert.equal(describeEvent(event("assigned"), units, "staff"), "Cô Lan nhận xử lý");
    assert.equal(
      describeEvent(event("forwarded", { from: "hoc_vu", to: "ctsv", reason: "Thuộc CTSV" }), units, "student"),
      "Chuyển từ Phòng Đào tạo sang Phòng CTSV: Thuộc CTSV"
    );
    assert.equal(
      describeEvent(event("status_changed", { to: "closed", auto: true }), units, "student"),
      "Tự đóng vì không có phản hồi"
    );
  });
});

const apiDetail: ApiTicketDetail = {
  id: "t1",
  code: "TK-000001",
  subject: "Xin bảo lưu",
  request_type: "hoc_vu.bao_luu",
  request_type_label: "Bảo lưu",
  unit_code: "hoc_vu",
  unit_name: "Phòng Đào tạo",
  kind: "request",
  priority: "normal",
  confidential: false,
  status: "open",
  origin: "form",
  sla_due_at: "2026-12-14T10:00:00Z",
  overdue: false,
  created_at: "2026-12-12T10:00:00Z",
  updated_at: "2026-12-12T10:00:00Z",
  last_activity_at: "2026-12-12T10:00:00Z",
  body: "Nội dung",
  fields: { ngay: "2026-01-05", hoc_ky: "HK1", extra: 3 },
  field_labels: { hoc_ky: "Học kỳ", ngay: "Ngày" },
  conversation_id: null,
  satisfaction: null,
  first_response_at: null,
  resolved_at: null,
  closed_at: null,
  messages: [],
  attachments: [],
  events: [],
};

describe("ticket mapping", () => {
  it("orders fields by the catalogue, keeps unknown ones and formats dates", () => {
    const detail = toTicketDetail(apiDetail);
    assert.deepEqual(detail.fields, [
      { key: "hoc_ky", label: "Học kỳ", value: "HK1" },
      { key: "ngay", label: "Ngày", value: "05/01/2026" },
      { key: "extra", label: "extra", value: "3" },
    ]);
    assert.equal(detail.canAct, false);
    assert.equal(detail.unread, false);
  });
});

describe("ticket service", () => {
  it("creates a ticket with the API's field names", async () => {
    const calls: { path: string; init?: RequestInit }[] = [];
    const service = createTicketService(async (path, init) => {
      calls.push({ path, init });
      return new Response(JSON.stringify(apiDetail), { status: 201 });
    });
    const ticket = await service.create({
      requestType: "hoc_vu.bao_luu",
      subject: "  Xin bảo lưu  ",
      body: "Nội dung đủ dài",
      fields: { hoc_ky: "HK1" },
      idempotencyKey: "key-12345678",
    });
    assert.equal(ticket.code, "TK-000001");
    assert.equal(calls[0].path, "/api/v1/tickets");
    const sent = JSON.parse(String(calls[0].init?.body));
    assert.deepEqual(sent, {
      request_type: "hoc_vu.bao_luu",
      subject: "Xin bảo lưu",
      body: "Nội dung đủ dài",
      fields: { hoc_ky: "HK1" },
      idempotency_key: "key-12345678",
      conversation_id: null,
      origin: "form",
    });
  });

  it("builds the staff queue query and surfaces API errors", async () => {
    const paths: string[] = [];
    const service = createTicketService(async (path) => {
      paths.push(path);
      if (path.includes("/assign"))
        return new Response(
          JSON.stringify({ detail: { code: "ticket_state", message: "Ticket đã đóng hoặc đã hủy." } }),
          { status: 409 }
        );
      return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 20 }));
    });
    await service.queue({ assigned: "unassigned", overdue: true, q: " TK-1 " });
    assert.equal(paths[0], "/api/v1/staff/tickets?status=active&assigned=unassigned&overdue=true&q=TK-1");
    await assert.rejects(service.take("t1"), (err: Error & { code?: string }) => {
      assert.equal(err.code, "ticket_state");
      assert.equal(err.message, "Ticket đã đóng hoặc đã hủy.");
      return true;
    });
  });
});
