// Sample data of /admin/community: no platform is connected and no API provides these numbers yet.

export type CommunityPlatformId = "discord" | "telegram" | "zalo" | "messenger" | "web";

export interface CommunityPlatform {
  id: CommunityPlatformId;
  name: string;
  detail: string;
  connected: boolean;
}

export interface HourlyActivity {
  hour: string;
  scanned: number;
  violations: number;
}

export const COMMUNITY_KPIS = {
  scanned: 1229,
  scannedGrowth: "+12,4%",
  flagged: 88,
  openIncidents: 44,
  critical: 20,
};

export const COMMUNITY_PLATFORMS: CommunityPlatform[] = [
  { id: "discord", name: "Discord", detail: "Đồng bộ 2 phút trước", connected: true },
  { id: "telegram", name: "Telegram", detail: "Đồng bộ 5 phút trước", connected: true },
  { id: "zalo", name: "Zalo", detail: "Cần ZALO_ACCESS_TOKEN", connected: false },
  { id: "messenger", name: "Messenger", detail: "Cần MESSENGER_PAGE_ACCESS_TOKEN", connected: false },
  { id: "web", name: "Web", detail: "Khung chat trên website", connected: true },
];

const HOURS = 48;
const FIRST_HOUR = 23;

// [hours since the start, platform, scanned, violations]; every other hour had no message.
const EVENTS: [number, CommunityPlatformId, number, number][] = [
  [0, "discord", 2, 0],
  [1, "discord", 7, 1],
  [1, "telegram", 3, 0],
  [21, "web", 1, 0],
  [23, "discord", 6, 0],
  [23, "telegram", 3, 0],
  [24, "discord", 5, 4],
  [24, "telegram", 3, 1],
  [42, "web", 1, 0],
  [47, "discord", 13, 4],
  [47, "telegram", 5, 1],
  [47, "web", 2, 0],
];

/** Messages scanned and violations per hour, over the last `hours` hours. */
export function hourlyActivity(
  hours: 24 | 48,
  platform: CommunityPlatformId | "all"
): HourlyActivity[] {
  const points = Array.from({ length: HOURS }, (_, i) => ({
    hour: `${String((FIRST_HOUR + i) % 24).padStart(2, "0")}h`,
    scanned: 0,
    violations: 0,
  }));
  for (const [index, source, scanned, violations] of EVENTS) {
    if (platform !== "all" && platform !== source) continue;
    points[index].scanned += scanned;
    points[index].violations += violations;
  }
  return points.slice(HOURS - hours);
}

export const COMMUNITY_HEALTH = {
  activeMembers: 2,
  newMembers: 0,
  rows: [
    { label: "Tin nhắn trong 24 giờ", value: 29 },
    { label: "Bị gắn cờ rủi ro", value: 10 },
    { label: "Thành viên vi phạm", value: 1 },
  ],
};

/** `flagged`: at least one message on the topic was flagged. */
export const COMMUNITY_TOPICS = [
  { name: "Đăng ký học phần", count: 7, flagged: false },
  { name: "Lịch thi cuối kỳ", count: 7, flagged: false },
  { name: "Mua bán tài khoản", count: 6, flagged: true },
  { name: "Thi hộ, học hộ", count: 6, flagged: true },
  { name: "Học phí", count: 5, flagged: false },
  { name: "Link lạ, lừa đảo", count: 4, flagged: true },
  { name: "Học bổng", count: 3, flagged: false },
];

export const COMMUNITY_DECISIONS = [
  { name: "Cho phép", count: 1141, color: "#10B981" },
  { name: "Chờ duyệt", count: 72, color: "#FBBF24" },
  { name: "Cảnh báo", count: 15, color: "#F97316" },
  { name: "Ẩn", count: 1, color: "#F43F5E" },
];

export const COMMUNITY_TOP_VIOLATION = { name: "Spam, quảng cáo", count: 41 };
