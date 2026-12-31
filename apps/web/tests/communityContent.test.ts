import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COMMUNITY_ENTRIES } from "../src/data/communityContentMock.ts";
import { filterEntries, parseTags, toEntry, validateEntry } from "../src/lib/communityContent.ts";

const draft = { title: " Tài liệu mới ", content: " Nội dung ", dataset: "Nội quy cộng đồng", tags: "Spam, an toàn, spam, " };

describe("community content", () => {
  it("searches title, content and tags without accents", () => {
    assert.deepEqual(filterEntries(COMMUNITY_ENTRIES, "phong tro", "").map((e) => e.title), ["Xem phòng trọ trước khi thuê"]);
    assert.equal(filterEntries(COMMUNITY_ENTRIES, "OTP", "").length, 1);
    assert.equal(filterEntries(COMMUNITY_ENTRIES, "", "Nội quy cộng đồng").length, 5);
    assert.equal(filterEntries(COMMUNITY_ENTRIES, "khong co gi ca xyz", "").length, 0);
  });

  it("requires a title and content, and refuses a duplicate title", () => {
    assert.deepEqual(Object.keys(validateEntry({ ...draft, title: " ", content: "" }, [], null)), ["title", "content"]);
    const [first] = COMMUNITY_ENTRIES;
    const same = { ...draft, title: first.title.toUpperCase() };
    assert.ok(validateEntry(same, COMMUNITY_ENTRIES, null).title);
    assert.deepEqual(validateEntry(same, COMMUNITY_ENTRIES, first.id), {});
  });

  it("cleans the saved entry", () => {
    assert.deepEqual(parseTags(draft.tags), ["spam", "an toàn"]);
    assert.equal(toEntry(draft, "x").title, "Tài liệu mới");
  });
});
