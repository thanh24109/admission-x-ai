import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/apiClient.ts";
import {
  normalizeName,
  toCreatePayload,
  toDocumentCategory,
  toUpdatePayload,
} from "../src/lib/documentCategories.ts";
import type { ApiDocumentCategory } from "../src/lib/documentCategories.ts";
import { removeVietnameseAccents, slugifyVietnamese } from "../src/lib/vietnameseText.ts";
import { createDocumentCategoryService } from "../src/services/documentCategoryService.ts";

const API_CATEGORY: ApiDocumentCategory = {
  id: "5b0c3f0e-1d2a-4f55-9a77-0c6a7f1b2c3d",
  name: "Học phí & học bổng",
  slug: "hoc-phi-hoc-bong",
  description: "Mức thu học phí...",
  document_count: 8,
  created_at: "2026-10-25T01:00:00Z",
  updated_at: "2026-10-25T01:00:00Z",
};

function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fakeAuthFetch(handler: (path: string, init: RequestInit) => Response) {
  const calls: { path: string; init: RequestInit }[] = [];
  const authFetch = async (path: string, init: RequestInit = {}) => {
    calls.push({ path, init });
    return handler(path, init);
  };
  return { authFetch, calls };
}

describe("vietnamese text helpers", () => {
  // Same cases as apps/api/tests/test_document_categories_unit.py::test_slugify.
  const cases: [string, string][] = [
    ["Quy chế đào tạo", "quy-che-dao-tao"],
    ["Học phí & học bổng", "hoc-phi-hoc-bong"],
    ["ĐIỀU KIỆN TỐT NGHIỆP", "dieu-kien-tot-nghiep"],
    ["  Lịch   học_thi -- 2025/2026 ", "lich-hoc-thi-2025-2026"],
    ["Rèn luyện (khen thưởng)", "ren-luyen-khen-thuong"],
    ["Ứng dụng AI", "ung-dung-ai"],
    ["!!!", ""],
  ];
  for (const [name, slug] of cases) {
    it(`slugifies "${name}" like the API`, () => {
      assert.equal(slugifyVietnamese(name), slug);
    });
  }

  it("caps the slug on a word boundary", () => {
    const slug = slugifyVietnamese("học phần ".repeat(30));
    assert.ok(slug.length <= 80);
    assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("removes accents including đ", () => {
    assert.equal(removeVietnameseAccents("Đại học Điện lực"), "Dai hoc Dien luc");
  });
});

describe("category mapping and payloads", () => {
  it("maps the API shape", () => {
    const category = toDocumentCategory(API_CATEGORY);
    assert.equal(category.documentCount, 8);
    assert.equal(category.slug, "hoc-phi-hoc-bong");
  });

  it("never sends a slug and normalizes the name", () => {
    assert.deepEqual(toCreatePayload({ name: "  Mới   tạo ", description: " Mô tả " }), {
      name: "Mới tạo",
      description: "Mô tả",
    });
    assert.equal(normalizeName(" a \t b "), "a b");
  });

  it("update sends only what changed", () => {
    const original = toDocumentCategory(API_CATEGORY);
    assert.deepEqual(
      toUpdatePayload({ name: " Học phí & học bổng ", description: original.description }, original),
      {}
    );
    assert.deepEqual(
      toUpdatePayload({ name: original.name, description: "Khác" }, original),
      { description: "Khác" }
    );
  });
});

describe("documentCategoryService", () => {
  it("lists with an optional server-side query", async () => {
    const { authFetch, calls } = fakeAuthFetch(() => json(200, [API_CATEGORY]));
    const service = createDocumentCategoryService(authFetch);
    const all = await service.list();
    await service.list("  học phí ");
    assert.equal(all[0].name, "Học phí & học bổng");
    assert.equal(calls[0].path, "/api/v1/document-categories");
    assert.equal(
      calls[1].path,
      `/api/v1/document-categories?q=${encodeURIComponent("học phí").replace(/%20/g, "+")}`
    );
  });

  it("previews slugs, creates, updates and deletes with move_to", async () => {
    const { authFetch, calls } = fakeAuthFetch((path, init) => {
      if (path.includes("slug-preview")) return json(200, { slug: "hoc-phi-hoc-bong-2" });
      if (init.method === "DELETE") return json(204, null);
      return json(init.method === "POST" ? 201 : 200, API_CATEGORY);
    });
    const service = createDocumentCategoryService(authFetch);
    const original = toDocumentCategory(API_CATEGORY);

    assert.equal(await service.previewSlug("Học phí học bổng", original.id), "hoc-phi-hoc-bong-2");
    await service.create({ name: "Mới", description: "" });
    await service.update(original, { name: "Tên mới", description: original.description });
    await service.remove(original.id, "target-id");

    assert.match(calls[0].path, /slug-preview\?name=.+&exclude=5b0c3f0e/);
    assert.equal(calls[1].init.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[1].init.body)), { name: "Mới", description: "" });
    assert.equal(calls[2].init.method, "PATCH");
    assert.deepEqual(JSON.parse(String(calls[2].init.body)), { name: "Tên mới" });
    assert.equal(calls[3].path, `/api/v1/document-categories/${original.id}?move_to=target-id`);
    assert.equal(calls[3].init.method, "DELETE");
  });

  it("does not call the API when an edit changes nothing", async () => {
    const { authFetch, calls } = fakeAuthFetch(() => json(200, API_CATEGORY));
    const original = toDocumentCategory(API_CATEGORY);
    const same = await createDocumentCategoryService(authFetch).update(original, {
      name: original.name,
      description: original.description,
    });
    assert.equal(same, original);
    assert.equal(calls.length, 0);
  });

  it("surfaces category_in_use with the backend message", async () => {
    const { authFetch } = fakeAuthFetch(() =>
      json(409, {
        detail: { code: "category_in_use", message: "Danh mục đang có tài liệu.", document_count: 3 },
      })
    );
    await assert.rejects(
      createDocumentCategoryService(authFetch).remove("x"),
      (error: unknown) =>
        error instanceof ApiError && error.code === "category_in_use" && error.status === 409
    );
  });
});
