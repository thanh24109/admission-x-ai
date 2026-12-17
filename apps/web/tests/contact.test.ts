import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  CAMPUSES,
  contactLinks,
  EMPTY_CONTACT,
  mapDirectionsUrl,
  mapEmbedUrl,
  validateContact,
} from "../src/lib/contact.ts";
import { NAV_ITEMS } from "../src/data/navigation.ts";

const VALID = {
  name: "Nguyễn Văn An",
  email: "an@gmail.com",
  phone: "",
  subject: "Hỏi & đáp",
  message: "Dòng 1\nhọc phí = ?",
};

describe("contact page", () => {
  it("comes right after the student menu in the header", () => {
    const students = NAV_ITEMS.findIndex((item) => item.id === "students");
    assert.equal(NAV_ITEMS[students + 1]?.href, "/lienhe");
  });

  it("builds map URLs that keep the typed address intact", () => {
    const origin = "Số 1 & 2, phố A?b=c";
    const embed = new URL(mapEmbedUrl(CAMPUSES[0], { origin, mode: "transit" }));
    assert.equal(embed.searchParams.get("saddr"), origin);
    assert.match(embed.searchParams.get("daddr") ?? "", /235 Hoàng Quốc Việt/);
    assert.equal(embed.searchParams.get("dirflg"), "r");
    assert.equal(embed.searchParams.get("output"), "embed");
    const open = new URL(mapDirectionsUrl(CAMPUSES[0], { origin, mode: "walking" }));
    assert.equal(open.searchParams.get("origin"), origin);
    assert.equal(open.searchParams.get("travelmode"), "walking");
    assert.equal(new URL(mapDirectionsUrl(CAMPUSES[0])).searchParams.has("origin"), false);
  });

  it("checks the required fields", () => {
    assert.deepEqual(Object.keys(validateContact(EMPTY_CONTACT)), ["name", "email", "subject", "message"]);
    assert.deepEqual(validateContact(VALID), {});
    assert.ok(validateContact({ ...VALID, phone: "123" }).phone);
    assert.ok(validateContact({ ...VALID, message: "a".repeat(1001) }).message);
  });

  it("writes the e-mail to the university without extra headers", () => {
    const { mailto, gmail } = contactLinks({ ...VALID, subject: "A&bcc=x@y.vn\nB" });
    const query = mailto.slice(mailto.indexOf("?") + 1);
    assert.ok(mailto.startsWith("mailto:hc@epu.edu.vn?"));
    assert.deepEqual([...new URLSearchParams(query).keys()], ["subject", "body"]);
    assert.equal(new URLSearchParams(query).get("subject"), "A&bcc=x@y.vn B");
    assert.ok(!mailto.includes("+"));
    assert.equal(new URL(gmail).searchParams.get("to"), "hc@epu.edu.vn");
  });
});
