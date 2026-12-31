import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COMMUNITY_DECISIONS, COMMUNITY_KPIS, COMMUNITY_TOP_VIOLATION } from "../src/data/adminCommunityMock.ts";
import { COMMUNITY_CASES } from "../src/data/communityCasesMock.ts";
import {
  actionProblem,
  applyAction,
  changeStatus,
  selectCases,
  summarizeCases,
  type CaseActionInput,
  type CaseFilters,
} from "../src/lib/communityCases.ts";

const ALL: CaseFilters = { sort: "severity", days: null, status: "all", platform: "all" };
const item = COMMUNITY_CASES[0];
const input = (patch: Partial<CaseActionInput> = {}): CaseActionInput => ({
  action: "direct_message",
  messageId: item.messages[0].id,
  note: "Vui lòng giữ lời lẽ đúng mực",
  duration: "1 giờ",
  confirmed: true,
  ...patch,
});

describe("community cases", () => {
  it("sample cases match the overview numbers", () => {
    const flagged = (list: typeof COMMUNITY_CASES) => list.reduce((n, c) => n + c.messages.length, 0);
    assert.deepEqual(summarizeCases(COMMUNITY_CASES), {
      total: COMMUNITY_KPIS.openIncidents,
      critical: COMMUNITY_KPIS.critical,
      unhandled: 43,
    });
    assert.equal(flagged(COMMUNITY_CASES), COMMUNITY_KPIS.flagged);
    assert.equal(flagged(COMMUNITY_CASES.filter((c) => c.category === "spam")), COMMUNITY_TOP_VIOLATION.count);
    assert.equal(COMMUNITY_DECISIONS.reduce((n, d) => n + d.count, 0), COMMUNITY_KPIS.scanned);
  });

  it("filters and sorts", () => {
    const bySeverity = selectCases(COMMUNITY_CASES, ALL).map((c) => c.severity);
    assert.equal(bySeverity.lastIndexOf("critical"), 19);
    assert.equal(selectCases(COMMUNITY_CASES, { ...ALL, sort: "newest" })[0].minutesAgo, 3);
    assert.equal(selectCases(COMMUNITY_CASES, { ...ALL, status: "watching" }).length, 1);
    const recent = selectCases(COMMUNITY_CASES, { ...ALL, days: 1, platform: "telegram" });
    assert.ok(recent.length > 0 && recent.every((c) => c.platform === "telegram" && c.minutesAgo <= 1440));
  });

  it("an action needs confirmation, and a direct message needs text", () => {
    assert.ok(actionProblem(item, input({ confirmed: false })));
    assert.ok(actionProblem(item, input({ note: "  " })));
    assert.equal(actionProblem(item, input({ action: "ban", note: "" })), null);
    assert.equal(applyAction(item, input({ confirmed: false }), "A"), item);
  });

  it("records the action, assigns the case and marks a deleted message", () => {
    const next = applyAction(item, input({ action: "delete_message", note: "" }), "A");
    assert.equal(next.status, "watching");
    assert.equal(next.assignee, "A");
    assert.equal(next.messages[0].deleted, true);
    assert.equal(next.log.length, item.log.length + 1);
    assert.ok(actionProblem(next, input({ action: "delete_message" })));
    assert.equal(item.messages[0].deleted, undefined);
    assert.equal(changeStatus(next, "resolved", "A").status, "resolved");
  });
});
