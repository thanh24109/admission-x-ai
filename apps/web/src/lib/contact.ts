/**
 * Contact page (/lienhe): map/directions links and the contact e-mail.
 * Relative imports so `node --test --experimental-strip-types` can run it.
 *
 * Every Google Maps URL of the page is built here, so changing the map provider touches this file
 * only. The embedded map uses Google's key-less embed, which Google does not document; the
 * "open in Google Maps" links use the documented Maps URLs API and always work on their own.
 */

import { EPU_FOOTER } from "../data/footer.ts";

export type TravelMode = "driving" | "transit" | "walking";

export const TRAVEL_MODES: readonly { id: TravelMode; label: string }[] = [
  { id: "driving", label: "Lái xe" },
  { id: "transit", label: "Xe buýt, tàu" },
  { id: "walking", label: "Đi bộ" },
];

/** `dirflg` values of the embedded map. */
const EMBED_MODE: Record<TravelMode, string> = { driving: "d", transit: "r", walking: "w" };

export interface Campus {
  label: string;
  address: string;
}

export const CAMPUSES: readonly Campus[] = EPU_FOOTER.campuses;

const campusQuery = (campus: Campus) => `Trường Đại học Điện lực, ${campus.address}`;

export interface Route {
  origin: string;
  mode: TravelMode;
}

/** Map of the campus, or the way to it when `route` is given. */
export function mapEmbedUrl(campus: Campus, route?: Route): string {
  const params: Record<string, string> = route
    ? { saddr: route.origin, daddr: campusQuery(campus), dirflg: EMBED_MODE[route.mode] }
    : { q: campusQuery(campus), z: "16" };
  return `https://www.google.com/maps?${new URLSearchParams({ ...params, hl: "vi", output: "embed" })}`;
}

/** Google Maps itself (app on phones); without an origin it starts from the current position. */
export function mapDirectionsUrl(campus: Campus, route?: Route): string {
  const params: Record<string, string> = { api: "1", destination: campusQuery(campus) };
  if (route) {
    params.origin = route.origin;
    params.travelmode = route.mode;
  }
  return `https://www.google.com/maps/dir/?${new URLSearchParams(params)}`;
}

export interface ContactMessage {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

export const EMPTY_CONTACT: ContactMessage = { name: "", email: "", phone: "", subject: "", message: "" };
/** Longer texts are cut by some mail programs when they arrive through a link. */
export const CONTACT_MESSAGE_MAX = 1000;

export type ContactErrors = Partial<Record<keyof ContactMessage, string>>;

export function validateContact(data: ContactMessage): ContactErrors {
  const errors: ContactErrors = {};
  if (!data.name.trim()) errors.name = "Vui lòng nhập họ và tên.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email.trim())) {
    errors.email = "Vui lòng nhập email đúng định dạng (VD: ten@gmail.com).";
  }
  const phone = data.phone.replace(/[\s.()-]/g, "");
  if (phone && !/^(0|\+84)\d{9,10}$/.test(phone)) {
    errors.phone = "Số điện thoại bắt đầu bằng 0 hoặc +84.";
  }
  if (!data.subject.trim()) errors.subject = "Vui lòng nhập tiêu đề.";
  if (!data.message.trim()) errors.message = "Vui lòng nhập nội dung.";
  else if (data.message.length > CONTACT_MESSAGE_MAX) {
    errors.message = `Nội dung tối đa ${CONTACT_MESSAGE_MAX} ký tự.`;
  }
  return errors;
}

export interface ContactLinks {
  /** Default mail program of the device. */
  mailto: string;
  /** Gmail in the browser, for devices without a mail program. */
  gmail: string;
}

/** The message as a ready-to-send e-mail to the university. */
export function contactLinks(data: ContactMessage): ContactLinks {
  const to = EPU_FOOTER.contacts.email;
  const subject = data.subject.trim().replace(/\s+/g, " ");
  const body = [
    data.message.trim(),
    "",
    "---",
    `Họ và tên: ${data.name.trim()}`,
    `Email: ${data.email.trim()}`,
    ...(data.phone.trim() ? [`Số điện thoại: ${data.phone.trim()}`] : []),
  ].join("\r\n");
  // encodeURIComponent, not URLSearchParams: mail programs show "+" instead of spaces.
  const text = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return {
    mailto: `mailto:${to}?${text}`,
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}
