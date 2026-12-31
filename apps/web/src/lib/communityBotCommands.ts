// Bot commands of /admin/community/bot-commands (sample data, kept in the page's state).

export type BotPlatform = "telegram" | "discord";

export interface BotCommandDraft {
  /** Shown to members in /help. */
  description: string;
  content: string;
  platforms: BotPlatform[];
}

export interface BotCommand extends BotCommandDraft {
  /** Without the slash. */
  name: string;
  /** What members get until someone writes the real answer. */
  defaultContent: string;
  /** "4 ngày trước", or null when nobody has saved it yet. */
  updated: string | null;
  /** Comes with the bot, so it cannot be deleted. */
  builtIn: boolean;
}

export const BOT_PLATFORMS: { id: BotPlatform; label: string }[] = [
  { id: "telegram", label: "Telegram" },
  { id: "discord", label: "Discord" },
];

// Limits both platforms accept: Telegram command names, Discord descriptions and messages.
export const NAME_MAX = 32;
export const DESCRIPTION_MAX = 100;
export const ANSWER_MAX = 2000;

const RESERVED = ["help", "start"];

export const usesDefault = (command: BotCommand) =>
  command.content.trim() === command.defaultContent;

export const toDraft = ({ description, content, platforms }: BotCommand): BotCommandDraft => ({
  description,
  content,
  platforms,
});

export function isChanged(command: BotCommand, draft: BotCommandDraft): boolean {
  return (
    draft.description !== command.description ||
    draft.content !== command.content ||
    BOT_PLATFORMS.some(({ id }) => draft.platforms.includes(id) !== command.platforms.includes(id))
  );
}

/** "/Event " → "event". */
export const normalizeName = (text: string) => text.trim().replace(/^\/+/, "").toLowerCase();

/** The problem with a new command's name, or null. */
export function nameError(text: string, commands: BotCommand[]): string | null {
  const name = normalizeName(text);
  if (!name) return "Hãy nhập tên lệnh.";
  if (!/^[a-z0-9_]+$/.test(name)) {
    return "Tên lệnh chỉ gồm chữ không dấu, số và dấu gạch dưới, không có khoảng trắng.";
  }
  if (name.length > NAME_MAX) return `Tên lệnh dài tối đa ${NAME_MAX} ký tự.`;
  if (RESERVED.includes(name)) return `/${name} là lệnh có sẵn của bot, hãy chọn tên khác.`;
  if (commands.some((command) => command.name === name)) return `Đã có lệnh /${name}.`;
  return null;
}

export function newCommand(text: string): BotCommand {
  const defaultContent = "Lệnh này chưa có nội dung.";
  return {
    name: normalizeName(text),
    description: "",
    content: defaultContent,
    defaultContent,
    platforms: ["telegram", "discord"],
    updated: null,
    builtIn: false,
  };
}

export type DraftErrors = Partial<Record<"content" | "platforms", string>>;

export function validateDraft(draft: BotCommandDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.content.trim()) errors.content = "Hãy nhập nội dung bot trả lời.";
  if (draft.platforms.length === 0) errors.platforms = "Hãy chọn ít nhất một nền tảng.";
  return errors;
}

export function applyDraft(command: BotCommand, draft: BotCommandDraft): BotCommand {
  return {
    ...command,
    description: draft.description.trim(),
    content: draft.content.trim(),
    platforms: draft.platforms,
    updated: "vừa xong",
  };
}
