// Keyword rules behind the trial page /admin/community/ai-lab. They run in the browser and call no
// AI model; they only recognise the wordings listed here.
import type { CaseCategory, CaseSeverity } from "./communityCases.ts";
import { removeVietnameseAccents } from "./vietnameseText.ts";

export type ModerationDecision = "allow" | "review" | "warn" | "hide";

export const DECISION_LABELS: Record<ModerationDecision, { label: string; note: string }> = {
  allow: { label: "Cho phép", note: "Không thấy dấu hiệu vi phạm theo bộ quy tắc." },
  review: { label: "Chờ Admin duyệt", note: "Nội dung cần Admin xem trước khi quyết định." },
  warn: { label: "Cảnh báo", note: "Nhắc thành viên về nội quy, tin nhắn vẫn hiển thị." },
  hide: { label: "Ẩn tin nhắn", note: "Ẩn khỏi kênh vì có dấu hiệu lừa đảo kèm liên kết." },
};

interface Rule {
  id: string;
  category: CaseCategory;
  severity: CaseSeverity;
  decision: ModerationDecision;
  score: number;
  reason: string;
  /** Matched against lower-case words separated by single spaces. */
  patterns: string[];
}

const GAP = "(?:\\S+ ){0,3}?";

// Most serious first: the first rule with a match names the result.
const RULES: Rule[] = [
  {
    id: "de-doa-01",
    category: "threat",
    severity: "critical",
    decision: "review",
    score: 85,
    reason: "Tin nhắn có lời lẽ đe dọa gây hại cho người khác.",
    patterns: [
      `(?:chém|giết|đâm|đập|đánh|xử) ${GAP}(?:mày|m|nó|thằng|con|chúng mày|tụi mày)`,
      "(?:chém|đánh|đập|đâm) chết",
      "(?:cho )?(?:mày )?biết tay",
      "chặn đường",
      "ăn đòn",
    ],
  },
  {
    id: "quay-roi-01",
    category: "harassment",
    severity: "high",
    decision: "review",
    score: 70,
    reason: "Tin nhắn xúc phạm hoặc làm phiền một người cụ thể.",
    patterns: [
      "(?:thằng|con|đồ) (?:ngu|điên|khùng|hâm|chó)",
      "(?:óc chó|mất dạy|vô học|câm mồm)",
      "(?:loại|thứ|đồ) như mày",
      "cho cả (?:lớp|trường|nhóm) cười",
      "chảnh",
    ],
  },
  {
    id: "lua-dao-01",
    category: "spam",
    severity: "high",
    decision: "review",
    score: 75,
    reason: "Tin nhắn giống quảng cáo hoặc lời mời chào lừa đảo.",
    patterns: [
      "việc nhẹ lương cao",
      `(?:bấm|nhấn|click) ${GAP}link`,
      "không cần giấy tờ",
      "giải ngân",
      `(?:bán|mua|cho thuê) ${GAP}(?:tài khoản|acc)`,
      "\\d+ ?k (?:một |1 )?ngày",
    ],
  },
  {
    id: "gian-lan-01",
    category: "cheating",
    severity: "medium",
    decision: "warn",
    score: 60,
    reason: "Tin nhắn mời chào thi hộ, học hộ, vi phạm quy chế đào tạo.",
    patterns: [
      `(?:nhận|thuê|tìm người|cần người|ai cần|ai nhận) ${GAP}(?:thi|học|điểm danh|làm bài) hộ`,
      "bao đậu",
    ],
  },
];

/** Everyday phrases that contain a flagged word. */
const HARMLESS = ["chém gió", "giết thời gian", "đánh giá", "đánh máy", "hộ khẩu", "đánh dấu"];

const LINK = /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|vn|xyz|top|info|me|ly)\b/i;

export interface ModerationStep {
  name: string;
  result: string;
}

export interface ModerationResult {
  decision: ModerationDecision;
  /** 0–100. */
  risk: number;
  category: CaseCategory | null;
  severity: CaseSeverity | null;
  ruleId: string | null;
  reason: string;
  /** Wordings that matched, as read by the rules. */
  evidence: string[];
  steps: ModerationStep[];
}

export function analyzeMessage(message: string): ModerationResult {
  const hasLink = LINK.test(message);
  const words = message
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  // Typed without accents: compare without them. Otherwise accents count ("danh" is not "đánh").
  const unaccented = removeVietnameseAccents(words) === words;
  const form = (text: string) => (unaccented ? removeVietnameseAccents(text) : text);

  let text = ` ${words} `;
  for (const phrase of HARMLESS) text = text.replaceAll(` ${form(phrase)} `, " · ");

  const matches = RULES.map((rule) => ({
    rule,
    found: rule.patterns.flatMap(
      (pattern) => text.match(new RegExp(`(?<= )(?:${form(pattern)})(?= )`, "u"))?.[0].trim() ?? []
    ),
  })).filter((match) => match.found.length > 0);

  const top = matches[0];
  const evidence = [...new Set(matches.flatMap((match) => match.found))];
  const hide = top?.rule.category === "spam" && hasLink;
  const decision: ModerationDecision = !top ? "allow" : hide ? "hide" : top.rule.decision;
  const risk = !top
    ? 0
    : Math.min(98, top.rule.score + (evidence.length - 1) * 5 + (hide ? 10 : 0));

  return {
    decision,
    risk,
    category: top?.rule.category ?? null,
    severity: top?.rule.severity ?? null,
    ruleId: top?.rule.id ?? null,
    reason: top?.rule.reason ?? "Tin nhắn không chứa cụm từ nào trong bộ quy tắc.",
    evidence,
    steps: [
      { name: "Đọc tin nhắn", result: unaccented ? "Chữ không dấu" : "Chữ có dấu" },
      {
        name: "Dò cụm từ",
        result: evidence.length ? `Khớp ${evidence.length} cụm từ` : "Không khớp cụm từ nào",
      },
      { name: "Kiểm tra liên kết", result: hasLink ? "Có liên kết" : "Không có liên kết" },
      { name: "Chấm rủi ro", result: `${risk}%` },
      { name: "Ra quyết định", result: DECISION_LABELS[decision].label },
    ],
  };
}
