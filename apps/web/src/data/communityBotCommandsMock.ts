import type { BotCommand } from "../lib/communityBotCommands.ts";

const EVENT_DEFAULT = "Chưa có thông báo mới về sự kiện hoặc lịch học.";
const WEEKLY_DEFAULT = "Chưa có bản tổng hợp tuần này.";
const RESOURCES_DEFAULT = "Chưa có tài liệu nào được chia sẻ.";

/** Sample commands; the bot does not read them yet. */
export const BOT_COMMANDS: BotCommand[] = [
  {
    name: "event",
    description: "",
    content: EVENT_DEFAULT,
    defaultContent: EVENT_DEFAULT,
    platforms: ["telegram", "discord"],
    updated: "4 ngày trước",
    builtIn: true,
  },
  {
    name: "daily",
    description: "Việc cần nhớ trong ngày",
    content:
      "Nhắc việc hôm nay:\n1. Xem lại lịch học và phòng học trên cổng sinh viên.\n2. Kiểm tra email trường.\n3. Có thắc mắc, hãy đăng vào kênh hỏi đáp để được hỗ trợ.",
    defaultContent: "Chưa có nội dung cho hôm nay.",
    platforms: ["telegram", "discord"],
    updated: "2 ngày trước",
    builtIn: true,
  },
  {
    name: "weekly",
    description: "",
    content: WEEKLY_DEFAULT,
    defaultContent: WEEKLY_DEFAULT,
    platforms: ["telegram", "discord"],
    updated: "4 ngày trước",
    builtIn: true,
  },
  {
    name: "resources",
    description: "",
    content: RESOURCES_DEFAULT,
    defaultContent: RESOURCES_DEFAULT,
    platforms: ["telegram", "discord"],
    updated: "4 ngày trước",
    builtIn: true,
  },
  {
    name: "admin",
    description: "Cách liên hệ quản trị viên",
    content:
      "Cần quản trị viên hỗ trợ? Hãy nhắn riêng cho người có nhãn Mod hoặc Admin trong nhóm, kèm ảnh chụp và liên kết tin nhắn liên quan. Không gửi mật khẩu hay mã OTP cho bất kỳ ai.",
    defaultContent: "Chưa có thông tin liên hệ quản trị viên.",
    platforms: ["telegram", "discord"],
    updated: "1 tuần trước",
    builtIn: true,
  },
];
