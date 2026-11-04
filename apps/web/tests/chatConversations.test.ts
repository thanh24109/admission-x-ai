import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  isSavedMessage,
  relativeTime,
  suggestionPage,
  toConversation,
  toConversationDetail,
  toFaq,
  toMessage,
} from "../src/lib/chatConversations.ts";
import type { ApiConversation, ApiMessage } from "../src/lib/chatConversations.ts";
import { createChatService } from "../src/services/chatService.ts";

const NOW = new Date("2026-11-04T10:00:00Z");

const CONVERSATION: ApiConversation = {
  id: "c1",
  title: "Điều kiện học bổng",
  message_count: 2,
  created_at: "2026-11-04T08:00:00Z",
  last_message_at: "2026-11-04T09:42:00Z",
};

const ANSWER: ApiMessage = {
  id: "m2",
  role: "assistant",
  content: "GPA từ 3,2.",
  citations: [
    { title: "Câu hỏi thường gặp", source: "Điều kiện học bổng?", excerpt: "GPA từ 3,2.", relevance: 100 },
    { source: "không có tiêu đề nên bị bỏ" },
  ],
  source: "faq",
  handover: false,
  feedback: "like",
  created_at: "2026-11-04T09:42:00Z",
};

describe("conversation mapping", () => {
  it("shows the time since the last message", () => {
    assert.equal(relativeTime("2026-11-04T09:59:30Z", NOW), "Vừa xong");
    assert.equal(relativeTime("2026-11-04T09:42:00Z", NOW), "18 phút trước");
    assert.equal(relativeTime("2026-11-04T08:00:00Z", NOW), "2 giờ trước");
    assert.equal(relativeTime("2026-11-01T10:00:00Z", NOW), "3 ngày trước");
    assert.equal(relativeTime("2026-10-01T10:00:00Z", NOW), "01/10/2026");
  });

  it("maps a conversation and only marks it loaded with its messages", () => {
    const listed = toConversation(CONVERSATION, NOW);
    assert.equal(listed.messageCount, 2);
    assert.equal(listed.updatedAt, "18 phút trước");
    assert.equal(listed.loaded, false);
    const detail = toConversationDetail({ ...CONVERSATION, messages: [ANSWER] }, NOW);
    assert.equal(detail.loaded, true);
    assert.equal(detail.messages[0].id, "m2");
  });

  it("maps a saved answer in Vietnam time and drops invalid citations", () => {
    const message = toMessage(ANSWER);
    assert.equal(message.timestamp, "16:42");
    assert.equal(message.source, "faq");
    assert.equal(message.feedback, "like");
    assert.equal(message.citations?.length, 1);
    assert.equal(message.citations?.[0].excerpt, "GPA từ 3,2.");
    assert.equal(toMessage({ ...ANSWER, citations: [] }).citations, undefined);
  });

  it("tells saved messages from local ones", () => {
    assert.equal(isSavedMessage("6f4927b1-7b1b-4c0d-8a49-32b96b531b8b"), true);
    assert.equal(isSavedMessage("msg-u-1730"), false);
    assert.equal(isSavedMessage("msg-error-1730"), false);
  });

  it("pages through the suggested questions", () => {
    const questions = ["1", "2", "3", "4", "5", "6", "7"];
    assert.deepEqual(suggestionPage(questions, 0), ["1", "2", "3", "4", "5", "6"]);
    assert.deepEqual(suggestionPage(questions, 1), ["7"]);
    assert.deepEqual(suggestionPage(questions, 2), ["1", "2", "3", "4", "5", "6"]);
    assert.deepEqual(suggestionPage(["1"], 3), ["1"]);
  });

  it("maps a FAQ", () => {
    const faq = toFaq({
      id: "f1",
      question: "Q?",
      answer: "A",
      is_published: false,
      use_count: 3,
      category: "Thi cử",
      keywords: ["thi lại"],
      source_url: "https://epu.edu.vn/",
      has_embedding: false,
      created_at: "2026-11-04T08:00:00Z",
      updated_at: "2026-11-04T08:00:00Z",
    });
    assert.deepEqual(faq, {
      id: "f1",
      question: "Q?",
      answer: "A",
      isPublished: false,
      useCount: 3,
      category: "Thi cử",
      sourceUrl: "https://epu.edu.vn/",
      hasEmbedding: false,
      updatedAt: "04/11/2026",
    });
  });
});

describe("chat service", () => {
  it("sends the conversation and the retry flag, and reads the saved ids", async () => {
    const calls: { path: string; method?: string; body?: string }[] = [];
    const service = createChatService(async (path, init) => {
      calls.push({ path, method: init?.method, body: init?.body as string | undefined });
      return new Response(
        JSON.stringify({
          answer: "Trả lời",
          citations: [],
          handover: false,
          source: "rag",
          conversation_title: "Tiêu đề",
          user_message_id: "u1",
          message_id: "a1",
        }),
        { status: 200 }
      );
    });
    const reply = await service.send("Câu hỏi", { conversationId: "c1", retry: true });
    assert.equal(calls[0].path, "/api/v1/chat");
    assert.deepEqual(JSON.parse(calls[0].body ?? ""), { message: "Câu hỏi", conversation_id: "c1", retry: true });
    assert.equal(reply.messageId, "a1");
    assert.equal(reply.userMessageId, "u1");
    assert.equal(reply.conversationTitle, "Tiêu đề");
    assert.equal(reply.source, "rag");
  });

  it("calls the conversation and FAQ endpoints", async () => {
    const calls: string[] = [];
    const service = createChatService(async (path, init) => {
      calls.push(`${init?.method ?? "GET"} ${path}`);
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (path.includes("/faqs/suggestions")) return new Response(JSON.stringify([{ id: "f", question: "Q?" }]));
      if (path.includes("/conversations?") || path === "/api/v1/conversations") {
        return new Response(JSON.stringify(init?.method === "POST" ? CONVERSATION : { items: [CONVERSATION], next_cursor: "x|y" }));
      }
      return new Response(JSON.stringify({ ...ANSWER, ...CONVERSATION }));
    });
    const page = await service.listConversations("a|b");
    assert.equal(page.nextCursor, "x|y");
    assert.equal((await service.createConversation()).loaded, true);
    await service.renameConversation("c1", "Mới");
    await service.setFeedback("c1", "m2", null);
    await service.clearMessages("c1");
    await service.deleteConversation("c1");
    assert.deepEqual(await service.suggestions(), ["Q?"]);
    assert.deepEqual(calls, [
      "GET /api/v1/conversations?cursor=a%7Cb",
      "POST /api/v1/conversations",
      "PATCH /api/v1/conversations/c1",
      "PUT /api/v1/conversations/c1/messages/m2/feedback",
      "DELETE /api/v1/conversations/c1/messages",
      "DELETE /api/v1/conversations/c1",
      "GET /api/v1/faqs/suggestions",
    ]);
  });

  it("surfaces API errors with their code", async () => {
    const service = createChatService(
      async () =>
        new Response(JSON.stringify({ detail: { code: "faq_duplicate", message: "Đã có câu hỏi này." } }), { status: 409 })
    );
    await assert.rejects(service.createFaq({ question: "Câu hỏi?", answer: "A", isPublished: true }), {
      code: "faq_duplicate",
    });
  });
});
