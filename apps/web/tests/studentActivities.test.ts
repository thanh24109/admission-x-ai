import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  defaultSourceForRole,
  summarySourceProblem,
  toParagraphs,
  uniqueSlug,
} from "../src/lib/studentActivities.ts";
import { ApiError } from "../src/lib/apiClient.ts";
import { summarizeArticle } from "../src/services/articleService.ts";

describe("quick create of student activity articles", () => {
  it("proposes the source of the account's role", () => {
    assert.equal(defaultSourceForRole("STUDENT_AFFAIRS"), "Phòng Công tác sinh viên");
    assert.equal(defaultSourceForRole("ADMIN"), "Ban Quản trị EPU");
    assert.equal(defaultSourceForRole(null), "Trường Đại học Điện lực");
  });

  it("builds a slug no other article has", () => {
    assert.equal(uniqueSlug("Ngày hội Đọc sách", []), "ngay-hoi-doc-sach");
    assert.equal(
      uniqueSlug("Ngày hội Đọc sách", ["ngay-hoi-doc-sach", "ngay-hoi-doc-sach-2"]),
      "ngay-hoi-doc-sach-3",
    );
    assert.equal(uniqueSlug("!!!", []), "bai-viet");
  });

  it("splits paragraphs and checks the text to summarise", () => {
    assert.deepEqual(toParagraphs(" A\n\n\n\nB\nC \n\n"), ["A", "B\nC"]);
    assert.match(summarySourceProblem("  ") ?? "", /trước/);
    assert.match(summarySourceProblem("ngắn") ?? "", /quá ngắn/);
    assert.match(summarySourceProblem("a".repeat(60_001)) ?? "", /quá dài/);
    assert.equal(summarySourceProblem("a".repeat(80)), null);
  });
});

describe("summarizeArticle", () => {
  it("posts title and text and returns the summary", async () => {
    let sent: unknown;
    const summary = await summarizeArticle(
      async (path, init) => {
        sent = [path, init?.method, JSON.parse(String(init?.body))];
        return Response.json({ summary: "Tóm tắt", model: "m" });
      },
      { title: " T ", content: " N " },
    );
    assert.equal(summary, "Tóm tắt");
    assert.deepEqual(sent, ["/api/v1/articles/summary", "POST", { title: "T", content: "N" }]);
  });

  it("passes on the server's message", async () => {
    await assert.rejects(
      summarizeArticle(
        async () => Response.json({ detail: { code: "gemini_busy", message: "Bận" } }, { status: 503 }),
        { title: "", content: "" },
      ),
      (error: unknown) => error instanceof ApiError && error.message === "Bận",
    );
  });
});
