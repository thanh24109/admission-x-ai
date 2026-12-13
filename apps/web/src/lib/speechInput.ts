/**
 * Voice input for the chat composer, via the browser's Web Speech API
 * (Chrome/Edge; the audio is recognised by the browser vendor's service).
 * Pure helpers here; the React hook lives in components/chat/useSpeechInput.ts.
 */

export const SPEECH_LANG = "vi-VN";
/** A recording stops by itself after this long. */
export const MAX_RECORDING_MS = 60_000;

export type SpeechErrorCode =
  | "unsupported"
  | "not-allowed"
  | "service-not-allowed"
  | "audio-capture"
  | "no-speech"
  | "network"
  | "aborted"
  | "language-not-supported"
  | string;

/** Vietnamese message for a recognition error; null when there is nothing to tell. */
export function speechErrorMessage(code: SpeechErrorCode): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "unsupported":
      return "Trình duyệt này chưa hỗ trợ nhập bằng giọng nói. Bạn hãy dùng Chrome hoặc Edge.";
    case "not-allowed":
    case "service-not-allowed":
      return "Bạn chưa cho phép dùng micro. Hãy bật quyền micro cho trang này rồi thử lại.";
    case "audio-capture":
      return "Không tìm thấy micro. Bạn kiểm tra lại thiết bị thu âm nhé.";
    case "no-speech":
      return "Mình chưa nghe thấy gì. Bạn nói lại gần micro hơn nhé.";
    case "network":
      return "Mất kết nối tới dịch vụ nhận diện giọng nói. Bạn kiểm tra mạng rồi thử lại.";
    case "language-not-supported":
      return "Trình duyệt chưa hỗ trợ nhận diện tiếng Việt.";
    default:
      return "Không nhận diện được giọng nói. Bạn thử lại nhé.";
  }
}

/** Joins what was already typed with what was said, one space between. */
export function mergeTranscript(base: string, spoken: string): string {
  const said = spoken.replace(/\s+/g, " ").trim();
  if (!said) return base;
  const typed = base.replace(/\s+$/, "");
  if (!typed) return said.charAt(0).toUpperCase() + said.slice(1);
  return `${typed} ${said}`;
}

/** 7_000 → "0:07". */
export function formatRecordingTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
