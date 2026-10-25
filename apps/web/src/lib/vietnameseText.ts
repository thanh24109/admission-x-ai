/**
 * Vietnamese text helpers shared by search boxes and the category form.
 *
 * slugifyVietnamese mirrors apps/api/app/core/slug.py; the API is the source of truth for
 * stored slugs (it also adds -2, -3, ... on conflicts).
 */

/** Strip diacritics: "Đào tạo" → "Dao tao". */
export function removeVietnameseAccents(str: string): string {
  if (!str) return "";
  return str
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const SLUG_MAX_LENGTH = 80;

/** "Học phí & học bổng" → "hoc-phi-hoc-bong"; "" when nothing usable is left. */
export function slugifyVietnamese(text: string): string {
  if (!text) return "";
  const words = removeVietnameseAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let slug = words.join("-");
  if (slug.length > SLUG_MAX_LENGTH) {
    const cut = slug.slice(0, SLUG_MAX_LENGTH);
    slug = cut.includes("-") ? cut.slice(0, cut.lastIndexOf("-")) : cut;
  }
  return slug.replace(/^-+|-+$/g, "");
}
