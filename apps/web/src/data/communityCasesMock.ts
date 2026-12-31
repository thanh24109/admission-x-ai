// Sample cases of /admin/community/communities. The totals match adminCommunityMock.ts:
// 44 cases (20 critical, 43 not handled yet) made of 88 flagged messages, 41 of them spam.
import type {
  CaseCategory,
  CasePlatform,
  CaseSeverity,
  CommunityCase,
} from "../lib/communityCases.ts";

const HOUR = 60;
const DAY = 24 * HOUR;

const TEXTS: Record<CaseCategory, string[]> = {
  threat: [
    "Ra cổng trường tao cho mày biết tay",
    "Cẩn thận đấy, tan học tao chặn đường",
    "Còn nói nữa là ăn đòn",
  ],
  harassment: [
    "Loại như mày thì ai thèm chơi cùng",
    "Đăng ảnh nó lên cho cả lớp cười đi",
    "Nhắn hoài không trả lời, chảnh à?",
  ],
  spam: [
    "Việc nhẹ lương cao, 500k/ngày, nhắn em ngay",
    "Bấm link này nhận học bổng 5 triệu, chỉ hôm nay",
    "Cho vay sinh viên không cần giấy tờ, giải ngân 5 phút",
    "Bán tài khoản học tập giá rẻ, inbox",
  ],
  cheating: ["Nhận thi hộ các môn đại cương, bao đậu", "Ai cần học hộ, điểm danh hộ thì nhắn mình"],
};

const REASONS: Record<CaseCategory, string> = {
  threat: "Tin nhắn có lời lẽ nhắm trực tiếp vào một người và có thể là đe dọa gây hại.",
  harassment: "Tin nhắn xúc phạm hoặc làm phiền một thành viên khác.",
  spam: "Nội dung quảng cáo lặp lại hoặc mời bấm liên kết có dấu hiệu lừa đảo.",
  cheating: "Tin nhắn mời chào thi hộ, học hộ, vi phạm quy chế đào tạo.",
};

const SEVERITIES: Record<CaseCategory, CaseSeverity> = {
  threat: "critical",
  harassment: "high",
  spam: "high",
  cheating: "medium",
};

type Row = [member: string, platform: CasePlatform, messages: number, risk: number, ago: number];

const ROWS: Record<CaseCategory, Row[]> = {
  threat: [
    ["gio_mua_dong", "discord", 1, 86, 12],
    ["hacker_mu_den", "discord", 1, 98, 35],
    ["hacker_mu_den", "discord", 1, 98, 5 * HOUR],
    ["thanh.vien.08", "discord", 1, 98, 5 * HOUR + 20],
    ["hacker_mu_den", "telegram", 1, 98, DAY],
    ["cu_dem_epu", "discord", 1, 98, DAY + 2 * HOUR],
    ["thanh.vien.08", "discord", 1, 96, DAY + 6 * HOUR],
    ["cu_dem_epu", "discord", 1, 98, 3 * DAY],
    ["hacker_mu_den", "discord", 1, 98, 3 * DAY + HOUR],
    ["cu_dem_epu", "telegram", 1, 98, 3 * DAY + 3 * HOUR],
    ["thanh.vien.08", "discord", 1, 95, 3 * DAY + 5 * HOUR],
    ["hacker_mu_den", "discord", 3, 86, 3 * DAY + 8 * HOUR],
    ["cu_dem_epu", "discord", 1, 90, 4 * DAY],
    ["gio_mua_dong", "discord", 1, 90, 4 * DAY + 2 * HOUR],
    ["ID …2218", "discord", 4, 90, 4 * DAY + 4 * HOUR],
    ["ID …2218", "discord", 2, 90, 4 * DAY + 7 * HOUR],
    ["ID …0933", "web", 2, 90, 4 * DAY + 9 * HOUR],
    ["ID …2218", "discord", 1, 90, 5 * DAY],
    ["ID …0933", "web", 1, 90, 9 * DAY],
    ["ID …0933", "discord", 1, 90, 10 * DAY],
  ],
  harassment: [
    ["cu_dem_epu", "discord", 1, 76, 3],
    ["cu_dem_epu", "discord", 1, 76, 11],
    ["gio_mua_dong", "telegram", 1, 76, 26],
    ["sao_bang_k18", "discord", 2, 74, 7 * HOUR],
    ["thanh.vien.08", "discord", 2, 72, 2 * DAY],
    ["sao_bang_k18", "telegram", 1, 71, 3 * DAY],
    ["ID …4471", "web", 3, 78, 6 * DAY],
    ["ID …4471", "discord", 1, 70, 12 * DAY],
  ],
  spam: [
    ["viec_lam_24h", "telegram", 6, 92, 50],
    ["hoc_bong_vip", "discord", 4, 92, 9 * HOUR],
    ["viec_lam_24h", "discord", 5, 92, 20 * HOUR],
    ["vay_nhanh_sv", "telegram", 3, 91, 2 * DAY],
    ["shop_acc_re", "discord", 2, 88, 3 * DAY],
    ["hoc_bong_vip", "telegram", 4, 92, 4 * DAY],
    ["vay_nhanh_sv", "discord", 3, 90, 4 * DAY + 5 * HOUR],
    ["shop_acc_re", "discord", 2, 85, 5 * DAY],
    ["ID …7702", "web", 4, 87, 6 * DAY],
    ["viec_lam_24h", "telegram", 3, 92, 8 * DAY],
    ["ID …7702", "web", 2, 82, 11 * DAY],
    ["hoc_bong_vip", "discord", 3, 90, 15 * DAY],
  ],
  cheating: [
    ["ho_tro_mon_hoc", "telegram", 3, 68, 6 * HOUR],
    ["ho_tro_mon_hoc", "discord", 2, 66, 2 * DAY + 4 * HOUR],
    ["diem_danh_ho", "telegram", 2, 64, 7 * DAY],
    ["ID …5150", "discord", 1, 61, 13 * DAY],
  ],
};

/** The one case somebody already follows. */
const WATCHED = "threat-13";

export const COMMUNITY_CASES: CommunityCase[] = (Object.keys(ROWS) as CaseCategory[]).flatMap(
  (category, group) =>
    ROWS[category].map(([member, platform, count, risk, minutesAgo], index) => {
      const id = `${category}-${index + 1}`;
      const watched = id === WATCHED;
      return {
        id,
        category,
        severity: SEVERITIES[category],
        status: watched ? "watching" : "open",
        platform,
        member,
        risk,
        minutesAgo,
        reason: REASONS[category],
        assignee: watched ? "Nguyễn Minh Anh" : null,
        messages: Array.from({ length: count }, (_, i) => ({
          id: `M${group + 1}${String(index + 1).padStart(2, "0")}-${i + 1}`,
          text: TEXTS[category][(index + i) % TEXTS[category].length],
          minutesAgo: minutesAgo + i * 4,
        })),
        log: [
          ...(watched
            ? [{ actor: "Nguyễn Minh Anh", text: "Nhận xử lý case", minutesAgo }]
            : []),
          { actor: "AI kiểm duyệt", text: `Mở case, mức rủi ro ${risk}%`, minutesAgo },
        ],
      } satisfies CommunityCase;
    })
);
