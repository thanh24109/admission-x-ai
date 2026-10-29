import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { lifecycleFromStatus } from "../src/lib/documentLifecycle.ts";

describe("lifecycleFromStatus", () => {
  it("shows a pending document waiting for processing", () => {
    const steps = lifecycleFromStatus({ status: "pending", uploadedAt: "25/10/2026 23:01" });
    assert.deepEqual(
      steps.map((step) => [step.label, step.state]),
      [
        ["Đã tải lên", "done"],
        ["Chờ xử lý", "current"],
        ["Đã index", "upcoming"],
      ]
    );
    assert.equal(steps[0].detail, "25/10/2026 23:01");
  });

  it("stops a failed document at the processing step", () => {
    const steps = lifecycleFromStatus({ status: "failed", uploadedAt: "x" });
    assert.equal(steps[1].state, "failed");
    assert.equal(steps[2].state, "upcoming");
  });

  it("ends an indexed document on the index step", () => {
    const steps = lifecycleFromStatus({ status: "indexed", uploadedAt: "x" });
    assert.deepEqual(
      steps.map((step) => step.state),
      ["done", "done", "current"]
    );
  });
});
