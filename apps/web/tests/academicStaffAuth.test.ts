import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MOCK_ADMIN_USER,
  MOCK_CANDIDATE_USER,
  MOCK_STAFF_USER,
  type MockRole,
} from "../src/types/mockAuth.ts";
import {
  STAFF_STATS,
  CATEGORY_DONUT_DATA,
  PENDING_DOCUMENTS,
  STUDENT_QUESTIONS,
  QUICK_ACTIONS,
  RECENT_ACTIVITIES,
} from "../src/data/staffMockData.ts";



describe("Academic Staff Role & Dashboard Unit Tests", () => {
  it("1. MockRole supports ACADEMIC_STAFF alongside ADMIN and CANDIDATE", () => {
    const roles: MockRole[] = ["ADMIN", "CANDIDATE", "ACADEMIC_STAFF"];
    assert.equal(roles.length, 3);
    assert.equal(MOCK_STAFF_USER.role, "ACADEMIC_STAFF");
    assert.equal(MOCK_STAFF_USER.email, "staff@epu.edu.vn");
  });

  it("2. Academic Staff is distinct from Admin and cannot claim Admin role", () => {
    assert.notEqual(MOCK_STAFF_USER.role, MOCK_ADMIN_USER.role);
    assert.notEqual(MOCK_STAFF_USER.id, MOCK_ADMIN_USER.id);
  });

  it("3. Academic Staff is distinct from Student/Candidate", () => {
    assert.notEqual(MOCK_STAFF_USER.role, MOCK_CANDIDATE_USER.role);
    assert.notEqual(MOCK_STAFF_USER.id, MOCK_CANDIDATE_USER.id);
  });

  it("4. Dashboard KPI math consistency: Total documents matches subcategory breakdown", () => {
    const totalDocCard = STAFF_STATS.find((s) => s.id === "total_docs");
    assert.ok(totalDocCard);
    assert.equal(totalDocCard.value, "124");

    // Check donut chart sum equals total document count (124)
    const donutSum = CATEGORY_DONUT_DATA.reduce((acc, cur) => acc + cur.count, 0);
    assert.equal(donutSum, 124);
  });

  it("5. Dashboard KPI Card 5 matches Training Programs count (15)", () => {
    const programCard = STAFF_STATS.find((s) => s.id === "training_programs");
    assert.ok(programCard);
    assert.equal(programCard.value, "15");
  });

  it("6. Pending documents count on Card 2 is consistent with urgent response requirement", () => {
    const pendingCard = STAFF_STATS.find((s) => s.id === "pending_docs");
    assert.ok(pendingCard);
    assert.equal(pendingCard.value, "12");
    assert.ok(PENDING_DOCUMENTS.length > 0);
  });

  it("7. Quick action links target legitimate implemented staff routes", () => {
    const validStaffPrefixes = ["/staff/", "/admin/"];
    QUICK_ACTIONS.forEach((action) => {
      const isValid = validStaffPrefixes.some((prefix) => action.href.startsWith(prefix));
      assert.ok(isValid, `Action href ${action.href} should point to valid staff/admin route`);
    });
  });

  it("8. Student questions and recent activities contain valid non-empty items", () => {
    assert.equal(STUDENT_QUESTIONS.length, 4);
    assert.equal(RECENT_ACTIVITIES.length, 4);
    STUDENT_QUESTIONS.forEach((q) => {
      assert.ok(q.studentName.length > 0);
      assert.ok(q.question.length > 0);
    });
  });
});
