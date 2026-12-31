// Rules of the community cases page (/admin/community/communities): filters, order and what each
// moderation action changes. Pure; the cases are sample data until a platform is connected.

export type CaseCategory = "threat" | "harassment" | "spam" | "cheating";
export type CaseSeverity = "critical" | "high" | "medium";
export type CaseStatus = "open" | "watching" | "resolved" | "dismissed";
export type CasePlatform = "discord" | "telegram" | "web";
export type CaseActionId = "direct_message" | "delete_message" | "mute" | "kick" | "ban";

export interface CaseMessage {
  id: string;
  text: string;
  minutesAgo: number;
  deleted?: boolean;
}

export interface CaseLogEntry {
  actor: string;
  text: string;
  minutesAgo: number;
}

export interface CommunityCase {
  id: string;
  category: CaseCategory;
  severity: CaseSeverity;
  status: CaseStatus;
  platform: CasePlatform;
  member: string;
  /** 0–100. */
  risk: number;
  minutesAgo: number;
  reason: string;
  assignee: string | null;
  messages: CaseMessage[];
  /** Newest first. */
  log: CaseLogEntry[];
}

export const CATEGORY_LABELS: Record<CaseCategory, string> = {
  threat: "Bạo lực / Đe dọa",
  harassment: "Quấy rối",
  spam: "Spam / Lừa đảo",
  cheating: "Gian lận học tập",
};
export const SEVERITY_LABELS: Record<CaseSeverity, string> = {
  critical: "Nghiêm trọng",
  high: "Cao",
  medium: "Trung bình",
};
export const STATUS_LABELS: Record<CaseStatus, string> = {
  open: "Đang mở",
  watching: "Đang theo dõi",
  resolved: "Đã xử lý",
  dismissed: "Bỏ qua",
};
export const PLATFORM_LABELS: Record<CasePlatform, string> = {
  discord: "Discord",
  telegram: "Telegram",
  web: "Web",
};

export const CASE_ACTIONS: Record<CaseActionId, { label: string; description: string }> = {
  direct_message: {
    label: "Nhắn riêng",
    description: "Gửi tin nhắn riêng cho thành viên. Không ảnh hưởng tới tài khoản hay nội dung đã đăng.",
  },
  delete_message: {
    label: "Xóa tin nhắn",
    description: "Xóa tin nhắn đã chọn khỏi kênh. Thành viên vẫn ở lại nhóm.",
  },
  mute: {
    label: "Tạm khóa chat",
    description: "Thành viên vẫn xem được kênh nhưng không gửi được tin trong thời gian đã chọn.",
  },
  kick: {
    label: "Mời ra khỏi nhóm",
    description: "Đưa thành viên ra khỏi nhóm. Họ có thể vào lại nếu có lời mời.",
  },
  ban: {
    label: "Cấm vĩnh viễn",
    description: "Đưa thành viên ra khỏi nhóm và không cho vào lại.",
  },
};

export const MUTE_DURATIONS = ["10 phút", "1 giờ", "24 giờ", "7 ngày"];

export interface CaseFilters {
  sort: "severity" | "newest" | "risk";
  /** Cases updated within this many days; null = any time. */
  days: number | null;
  status: CaseStatus | "all";
  platform: CasePlatform | "all";
}

const SEVERITY_ORDER: Record<CaseSeverity, number> = { critical: 0, high: 1, medium: 2 };

export function selectCases(cases: CommunityCase[], filters: CaseFilters): CommunityCase[] {
  return cases
    .filter(
      (item) =>
        (filters.days === null || item.minutesAgo <= filters.days * 24 * 60) &&
        (filters.status === "all" || item.status === filters.status) &&
        (filters.platform === "all" || item.platform === filters.platform)
    )
    .sort((a, b) => {
      if (filters.sort === "severity" && a.severity !== b.severity) {
        return SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      }
      if (filters.sort === "risk" && a.risk !== b.risk) return b.risk - a.risk;
      return a.minutesAgo - b.minutesAgo;
    });
}

export function summarizeCases(cases: CommunityCase[]) {
  return {
    total: cases.length,
    critical: cases.filter((item) => item.severity === "critical").length,
    unhandled: cases.filter((item) => item.status === "open" && !item.assignee).length,
  };
}

export function timeAgo(minutes: number): string {
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} giờ trước`;
  return `${Math.floor(minutes / (24 * 60))} ngày trước`;
}

export interface CaseActionInput {
  action: CaseActionId;
  messageId: string;
  /** Text sent to the member (direct message) or the reason kept in the log. */
  note: string;
  duration: string;
  confirmed: boolean;
}

/** Why the action cannot run yet, or null. */
export function actionProblem(item: CommunityCase, input: CaseActionInput): string | null {
  const message = item.messages.find((entry) => entry.id === input.messageId);
  if (!message) return "Hãy chọn tin nhắn áp dụng.";
  if (input.action === "delete_message" && message.deleted) return "Tin nhắn này đã được xóa.";
  if (input.action === "direct_message" && !input.note.trim()) {
    return "Nhắn riêng cần có nội dung.";
  }
  if (!input.confirmed) return "Hãy xác nhận đã xem lại case.";
  return null;
}

function touch(item: CommunityCase, actor: string, text: string): CommunityCase {
  return { ...item, minutesAgo: 0, log: [{ actor, text, minutesAgo: 0 }, ...item.log] };
}

export function changeStatus(
  item: CommunityCase,
  status: CaseStatus,
  actor: string
): CommunityCase {
  if (item.status === status) return item;
  const text = `Đổi trạng thái: ${STATUS_LABELS[item.status]} → ${STATUS_LABELS[status]}`;
  return { ...touch(item, actor, text), status };
}

export function assignCase(item: CommunityCase, actor: string): CommunityCase {
  return { ...touch(item, actor, "Nhận xử lý case"), assignee: actor };
}

/** Records the action; an open case becomes watched, and an unassigned one goes to the actor. */
export function applyAction(
  item: CommunityCase,
  input: CaseActionInput,
  actor: string
): CommunityCase {
  if (actionProblem(item, input)) return item;
  const note = input.note.trim();
  const text = [
    CASE_ACTIONS[input.action].label + (input.action === "mute" ? ` ${input.duration}` : ""),
    note && `“${note}”`,
  ]
    .filter(Boolean)
    .join(": ");
  return {
    ...touch(item, actor, text),
    status: item.status === "open" ? "watching" : item.status,
    assignee: item.assignee ?? actor,
    messages:
      input.action === "delete_message"
        ? item.messages.map((entry) =>
            entry.id === input.messageId ? { ...entry, deleted: true } : entry
          )
        : item.messages,
  };
}
