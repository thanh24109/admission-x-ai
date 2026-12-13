import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_UTTERANCE_CHARS,
  pickVietnameseVoice,
  splitForSpeech,
  toSpeakableText,
} from "../src/lib/speechOutput.ts";

test("toSpeakableText drops markdown, citation markers and bullets, reads links as domains", () => {
  const text = toSpeakableText(
    "Sinh viên đăng nhập **Cổng thông tin** tại https://sinhvien.epu.edu.vn/lich-hoc [1]\n- Chọn Xem lịch học\n- Kiểm tra thường xuyên [2]."
  );
  assert.equal(
    text,
    "Sinh viên đăng nhập Cổng thông tin tại sinhvien.epu.edu.vn. Chọn Xem lịch học. Kiểm tra thường xuyên."
  );
});

test("splitForSpeech keeps short text whole and cuts long text at sentence ends", () => {
  assert.deepEqual(splitForSpeech("Một câu ngắn."), ["Một câu ngắn."]);
  const sentence = "Đây là một câu khá dài để kiểm tra việc chia nhỏ văn bản khi đọc. ";
  const pieces = splitForSpeech(sentence.repeat(10));
  assert.ok(pieces.length > 1);
  for (const piece of pieces) {
    assert.ok(piece.length <= MAX_UTTERANCE_CHARS);
    assert.ok(piece.endsWith("."));
  }
});

test("splitForSpeech cuts a sentence longer than the limit at spaces", () => {
  const long = `${"từ ".repeat(200)}cuối.`;
  const pieces = splitForSpeech(long, 50);
  assert.ok(pieces.every((piece) => piece.length <= 50));
  assert.equal(pieces.join(" ").replace(/\s+/g, " "), long.replace(/\s+/g, " ").trim());
});

test("pickVietnameseVoice prefers natural voices and needs a Vietnamese one", () => {
  const voices = [
    { name: "Microsoft David", lang: "en-US" },
    { name: "Microsoft An", lang: "vi-VN" },
    { name: "Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)", lang: "vi-VN" },
  ];
  assert.equal(pickVietnameseVoice(voices)?.name, voices[2].name);
  assert.equal(pickVietnameseVoice([{ name: "Microsoft David", lang: "en-US" }]), null);
  assert.equal(pickVietnameseVoice([{ name: "x", lang: "vi_VN" }])?.name, "x");
});
