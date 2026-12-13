import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatRecordingTime,
  mergeTranscript,
  speechErrorMessage,
} from "../src/lib/speechInput.ts";

describe("speech input helpers", () => {
  it("merges what was said into what was typed", () => {
    assert.equal(mergeTranscript("", "  học bổng   loại giỏi "), "Học bổng loại giỏi");
    assert.equal(mergeTranscript("Cho em hỏi", "điều kiện học bổng"), "Cho em hỏi điều kiện học bổng");
    assert.equal(mergeTranscript("Cho em hỏi   ", "về học phí"), "Cho em hỏi về học phí");
    assert.equal(mergeTranscript("giữ nguyên", "   "), "giữ nguyên");
  });

  it("formats the recording clock", () => {
    assert.equal(formatRecordingTime(0), "0:00");
    assert.equal(formatRecordingTime(7_400), "0:07");
    assert.equal(formatRecordingTime(65_000), "1:05");
  });

  it("explains errors in Vietnamese and stays quiet on abort", () => {
    assert.equal(speechErrorMessage("aborted"), null);
    assert.match(speechErrorMessage("not-allowed") ?? "", /micro/);
    assert.match(speechErrorMessage("unsupported") ?? "", /Chrome hoặc Edge/);
    assert.ok(speechErrorMessage("something-new"));
  });
});
