/**
 * Rules of the "Tạo nhanh" form of Hoạt động sinh viên articles (no React, no network).
 * Relative imports so `node --test --experimental-strip-types` can run it.
 */

import { slugifyVietnamese } from "../data/adminStudentActivitiesMock.ts";
import type { AppRole } from "../types/auth.ts";

/** Same limits as app/schemas/article.py. */
export const MIN_SUMMARY_SOURCE_CHARS = 80;
export const MAX_SUMMARY_SOURCE_CHARS = 60_000;

/** "Đơn vị / Nguồn tin" proposed for an article, from the role of the signed-in account. */
const SOURCE_BY_ROLE: Partial<Record<AppRole, string>> = {
  ADMIN: "Ban Quản trị EPU",
  STUDENT_AFFAIRS: "Phòng Công tác sinh viên",
  ACADEMIC_STAFF: "Phòng Đào tạo",
  IT_SUPPORT: "Trung tâm CNTT",
};

export function defaultSourceForRole(role: AppRole | null | undefined): string {
  return (role && SOURCE_BY_ROLE[role]) || "Trường Đại học Điện lực";
}

/** Slug of the title, suffixed -2, -3… when an article already has it. */
export function uniqueSlug(title: string, taken: readonly string[]): string {
  const base = slugifyVietnamese(title) || "bai-viet";
  let slug = base;
  for (let n = 2; taken.includes(slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

/** Paragraphs of the editor's plain text (blocks separated by blank lines). */
export function toParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Why the AI cannot summarise this text yet, or null when it can. */
export function summarySourceProblem(text: string): string | null {
  const length = text.trim().length;
  if (length === 0) return "Nhập hoặc dán nội dung chi tiết trước, AI sẽ tóm tắt từ nội dung đó.";
  if (length < MIN_SUMMARY_SOURCE_CHARS) {
    return `Nội dung còn quá ngắn để tóm tắt (cần ít nhất ${MIN_SUMMARY_SOURCE_CHARS} ký tự).`;
  }
  if (length > MAX_SUMMARY_SOURCE_CHARS) {
    return "Nội dung quá dài để AI tóm tắt (tối đa 60.000 ký tự). Anh/chị có thể tự viết tóm tắt.";
  }
  return null;
}
