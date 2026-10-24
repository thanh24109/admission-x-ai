import test from "node:test";
import assert from "node:assert/strict";
import { MOCK_USERS, MOCK_USER_STATS } from "../src/data/userMockData.ts";

test("Admin User Management - Requirements & Data Integrity Suite", async (t) => {
  await t.test("1. KPI metrics are mathematically consistent with mock data", () => {
    assert.equal(MOCK_USER_STATS.totalUsers, 1248);
    assert.equal(MOCK_USER_STATS.students, 1112);
    assert.equal(MOCK_USER_STATS.officers, 86);
    assert.equal(MOCK_USER_STATS.admins, 50);
    // 1112 + 86 + 50 = 1248
    assert.equal(
      MOCK_USER_STATS.students + MOCK_USER_STATS.officers + MOCK_USER_STATS.admins,
      MOCK_USER_STATS.totalUsers
    );
    assert.equal(MOCK_USER_STATS.lockedUsers, 8);
  });

  await t.test("2. Only 3 roles are supported: student, officer, admin (NO lecturer)", () => {
    const validRoles = new Set(["student", "officer", "admin"]);
    const userRoles = new Set(MOCK_USERS.map((u) => u.role));

    // Ensure no lecturer exists
    assert.equal(userRoles.has("lecturer" as any), false);

    // Ensure all users belong strictly to the 3 permitted roles
    for (const role of userRoles) {
      assert.ok(validRoles.has(role), `Unexpected role found: ${role}`);
    }
  });

  await t.test("3. All avatar images are removed and use unified grey background with dark text", () => {
    for (const user of MOCK_USERS) {
      assert.equal(
        (user as any).avatarUrl,
        undefined,
        `User ${user.name} still has an avatarUrl!`
      );
      assert.equal(
        user.avatarColorClass,
        "bg-[#F1F5F9] text-[#0F172A] dark:bg-slate-800 dark:text-slate-100",
        `User ${user.name} does not use unified grey avatar`
      );
    }
  });

  await t.test("4. Students have 0 administrative permissions", () => {
    const students = MOCK_USERS.filter((u) => u.role === "student");
    assert.ok(students.length > 0);
    for (const student of students) {
      assert.equal(
        student.permissionsCount,
        0,
        `Student ${student.name} should have 0 permissions, but has ${student.permissionsCount}`
      );
    }
  });

  await t.test("4. Unfiltered user list first item matches screenshot data", () => {
    assert.ok(MOCK_USERS.length >= 10);
    const user1 = MOCK_USERS[0];
    assert.equal(user1.name, "Nguyễn Văn An");
    assert.equal(user1.code, "SV20230001");
    assert.equal(user1.role, "student");
    assert.equal(user1.status, "active");
    assert.equal(user1.department, "Khoa Công nghệ thông tin");
  });

  await t.test("5. Filtering by role 'officer' includes converted staff members", () => {
    const officers = MOCK_USERS.filter((u) => u.role === "officer");
    assert.ok(officers.length >= 4);

    // Lê Minh Đức and Phạm Thị Thu Hà are officers
    const duc = officers.find((u) => u.name === "Lê Minh Đức");
    assert.ok(duc);
    assert.equal(duc.roleLabel, "Cán bộ");

    const ha = officers.find((u) => u.name === "Phạm Thị Thu Hà");
    assert.ok(ha);
    assert.equal(ha.roleLabel, "Cán bộ");
  });

  await t.test("6. Filtering by status 'locked' accurately isolates locked accounts", () => {
    const locked = MOCK_USERS.filter((u) => u.status === "locked");
    assert.ok(locked.length >= 1);
    const trang = locked.find((u) => u.name === "Lê Thùy Trang");
    assert.ok(trang);
    assert.equal(trang.statusLabel, "Đã khóa");
  });
});
