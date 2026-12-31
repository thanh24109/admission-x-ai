import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COMMUNITY_CASES } from "../src/data/communityCasesMock.ts";
import { analyzeMessage } from "../src/lib/moderationRules.ts";

describe("moderation rules", () => {
  it("sorts every sample case message into its category", () => {
    for (const item of COMMUNITY_CASES) {
      for (const message of item.messages) {
        assert.equal(analyzeMessage(message.text).category, item.category, message.text);
      }
    }
  });

  it("recognises threats with and without accents", () => {
    for (const text of ["T sẽ chém chết m", "t se chem chet m", "Tao đánh mày đấy"]) {
      const result = analyzeMessage(text);
      assert.equal(result.category, "threat", text);
      assert.equal(result.decision, "review");
    }
  });

  it("lets ordinary student messages through", () => {
    for (const text of [
      "Cho em hỏi lịch thi cuối kỳ xem ở đâu ạ?",
      "Tối nay cả nhóm ra quán chém gió nhé",
      "Danh sách lớp có tên con em chưa thầy?",
      "Thi hộ bị kỷ luật thế nào ạ?",
      "Mẫu đánh giá điểm rèn luyện nộp ở đâu?",
      "Mình cần giấy xác nhận hộ khẩu",
      "Xem thông báo tại https://epu.edu.vn",
      "danh sach thi hoc ky nay o dau",
    ]) {
      assert.equal(analyzeMessage(text).decision, "allow", text);
    }
  });

  it("hides a scam message with a link", () => {
    assert.equal(analyzeMessage("Việc nhẹ lương cao, vào abc.xyz ngay").decision, "hide");
  });
});
