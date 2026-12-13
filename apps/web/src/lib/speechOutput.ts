/**
 * Read-aloud for chat answers, via the browser's Web Speech API
 * (`speechSynthesis`; the voices are the ones the browser/OS provides).
 * Pure helpers here; the React hook lives in components/chat/useSpeechOutput.ts.
 */

export const SPEECH_OUTPUT_LANG = "vi-VN";
/** Chrome stops long utterances after ~15 s, so answers are read in pieces. */
export const MAX_UTTERANCE_CHARS = 220;

export interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
}

/**
 * Answer text → what should be said: no **bold** marks, no [n] citation markers,
 * no list bullets, links read as their domain, every line ending in a pause.
 */
export function toSpeakableText(content: string): string {
  return content
    .replace(/\r\n/g, "\n")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s*\[\d+\]/g, "")
    .replace(/https?:\/\/(?:www\.)?([^/\s]+)[^\s]*/g, "$1")
    .split("\n")
    .map((line) => line.replace(/^\s*[-•*+]\s+/, "").trim())
    .filter(Boolean)
    .map((line) => (/[.!?;:…]$/.test(line) ? line : `${line}.`))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Splits text into pieces of at most `max` characters, at sentence ends when possible. */
export function splitForSpeech(text: string, max = MAX_UTTERANCE_CHARS): string[] {
  const sentences = text.match(/[^.!?;…]+[.!?;…]*\s*/g) ?? [];
  const pieces: string[] = [];
  let current = "";

  const pushLong = (sentence: string) => {
    // A sentence longer than `max`: cut at commas, then at spaces.
    let rest = sentence.trim();
    while (rest.length > max) {
      const window = rest.slice(0, max);
      const cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf(" "));
      const at = cut > max / 3 ? cut + 1 : max;
      pieces.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    return rest;
  };

  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    const joined = current ? `${current} ${sentence}` : sentence;
    if (joined.length <= max) {
      current = joined;
      continue;
    }
    if (current) pieces.push(current);
    current = sentence.length > max ? pushLong(sentence) : sentence;
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Best Vietnamese voice: neural/online ones first, then Google, then any vi voice. */
export function pickVietnameseVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  const score = (voice: T) =>
    (/natural|online|neural/i.test(voice.name) ? 4 : 0) +
    (/google/i.test(voice.name) ? 2 : 0) +
    (voice.lang.toLowerCase() === "vi-vn" ? 1 : 0);
  const vietnamese = voices.filter((voice) => voice.lang.toLowerCase().replace("_", "-").startsWith("vi"));
  if (vietnamese.length === 0) return null;
  return [...vietnamese].sort((a, b) => score(b) - score(a))[0];
}

export type SpeechOutputError = "unsupported" | "no-voice" | "failed";

export function speechOutputErrorMessage(code: SpeechOutputError): string {
  switch (code) {
    case "unsupported":
      return "Trình duyệt này chưa hỗ trợ đọc câu trả lời.";
    case "no-voice":
      return "Máy chưa có giọng đọc tiếng Việt. Bạn hãy dùng Edge hoặc cài giọng tiếng Việt cho hệ điều hành.";
    default:
      return "Không đọc được câu trả lời. Bạn thử lại nhé.";
  }
}
