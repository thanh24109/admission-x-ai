/**
 * SAMPLE DATA (dữ liệu minh họa) for the upload dialog in demo mode: what the "Tự điền" step of
 * the design would read from the first page (number, type, issuer, dates). There is no extraction
 * yet, so the values are guessed from the file name; replace with the extraction API.
 */
import type { UploadDetails } from "../types/knowledgeDocument.ts";

export const UPLOAD_DOC_TYPES = ["Thông báo", "Quyết định", "Quy định", "Quy chế", "Hướng dẫn", "Biểu mẫu"];

export const UPLOAD_ISSUERS = [
  "Phòng Công tác sinh viên",
  "Phòng Đào tạo",
  "Phòng Kế hoạch – Tài chính",
  "Phòng Khảo thí & ĐBCL",
  "Ban Giám hiệu",
];

function formatDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function plusDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** "3863-tb-dang-ki-xet-cap-hoc-bong.pdf" → "3863 tb dang ki xet cap hoc bong". */
function nameWords(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_\-.]+/g, " ")
    .trim();
}

/** Category id of the sample categories (data/knowledgeDocumentsMock.ts) guessed from the name. */
export function suggestCategoryId(fileName: string): string | undefined {
  const words = nameWords(fileName).toLowerCase();
  if (/hoc bong|hoc phi|mien giam/.test(words)) return "cat-02";
  if (/lich thi|lich hoc/.test(words)) return "cat-03";
  if (/tot nghiep|chuan dau ra/.test(words)) return "cat-05";
  if (/ren luyen|khen thuong/.test(words)) return "cat-06";
  if (/dao tao|hoc phan|tin chi/.test(words)) return "cat-01";
  return undefined;
}

/** Title shown before the user edits it: the file name made readable. */
export function suggestTitle(fileName: string): string {
  const words = nameWords(fileName).replace(/^\d+\s+(tb|qd|qđ)\s+/i, "");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function suggestUploadDetails(fileName: string, fileType: string, today: Date): UploadDetails {
  const words = nameWords(fileName).toLowerCase();
  const number = /(?:^|\s)(\d{2,5})(?:\s|$)/.exec(words)?.[1];
  const isForm = /(^|\s)(don|mau|bieu mau)(\s|$)/.test(words) || fileType === "doc";
  const isNotice = /(^|\s)tb(\s|$)/.test(words) || words.includes("thong bao");
  const isDecision = /(^|\s)(qd|qđ)(\s|$)/.test(words);
  const docType = isForm ? "Biểu mẫu" : isNotice ? "Thông báo" : isDecision ? "Quyết định" : "Quy định";
  const suffix = isNotice ? "TB-ĐHĐL" : "QĐ-ĐHĐL";
  const issuedAt = formatDate(plusDays(today, -2));

  if (isForm) {
    return {
      docNumber: "",
      docType,
      issuer: UPLOAD_ISSUERS[0],
      issuedAt: "",
      validFrom: formatDate(today),
      validTo: "",
      noExpiry: true,
      audienceText: "Sinh viên đại học chính quy",
      visibility: "public",
      replaces: "",
      attachmentsText: "",
      afterUpload: "run",
      fileNote: "nhận diện là biểu mẫu · lưu làm tệp đính kèm",
      autoFilled: ["title", "docType"],
    };
  }
  return {
    docNumber: number ? `${number}/${suffix}` : "",
    docType,
    issuer: UPLOAD_ISSUERS[0],
    issuedAt,
    validFrom: issuedAt,
    validTo: isNotice ? formatDate(plusDays(today, 17)) : "",
    noExpiry: !isNotice,
    audienceText: isNotice ? "Sinh viên đại học chính quy, Năm 2, 3, 4" : "Sinh viên đại học chính quy",
    visibility: "public",
    replaces: "",
    attachmentsText: "",
    afterUpload: "review",
    fileNote: fileType === "pdf" ? "4 trang · có text layer" : "đã đọc được nội dung",
    autoFilled: number
      ? ["title", "docNumber", "docType", "issuer", "issuedAt", "validFrom", "validTo"]
      : ["title", "docType", "issuer", "issuedAt"],
  };
}
