"use client";

import React from "react";
import { AlertCircle, Info, Sparkles } from "lucide-react";
import { CategoryOption, UploadDetails, UploadQueueItem } from "@/types/knowledgeDocument";
import { TITLE_MAX_LENGTH } from "@/lib/knowledgeDocuments";
import { UPLOAD_DOC_TYPES, UPLOAD_ISSUERS } from "@/data/uploadSuggestionsMock";

type MetadataField = "title" | "categoryId" | "description" | "keywordsText";

interface UploadMetadataFormProps {
  item: UploadQueueItem;
  categories: CategoryOption[];
  titleMissing: boolean;
  onChange: (id: string, field: MetadataField, value: string) => void;
  /** Demo mode: changes to the fields of the design the API does not store yet. */
  onChangeDetails?: (id: string, patch: Partial<UploadDetails>) => void;
  /** Titles offered in "Thay thế cho văn bản". */
  replaceOptions?: string[];
  disabled?: boolean;
}

/** Marks a value read from the first page, to be checked by the user. */
function AutoFilled() {
  return (
    <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-px rounded-md bg-violet-50 dark:bg-violet-950/40 text-[10px] font-semibold text-violet-600 dark:text-violet-300 align-middle">
      <Sparkles aria-hidden="true" className="w-2.5 h-2.5" />
      Tự điền
    </span>
  );
}

const INPUT_CLASS =
  "w-full h-10 px-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-[#07164F] dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all disabled:opacity-60";
const LABEL_CLASS = "block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5";
const LEGEND_CLASS = "text-sm font-bold text-[#07164F] dark:text-white mb-3";

/** Right pane of the upload dialog: the metadata the API stores with the selected file. */
export function UploadMetadataForm({
  item,
  categories,
  titleMissing,
  onChange,
  onChangeDetails,
  replaceOptions = [],
  disabled = false,
}: UploadMetadataFormProps) {
  const titleId = `upload-title-${item.id}`;
  const set = (field: MetadataField) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => onChange(item.id, field, e.target.value);
  const details = item.details;
  const auto = (field: keyof UploadDetails | "title") => details?.autoFilled.includes(field) ?? false;
  const setDetail = (field: keyof UploadDetails) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => onChangeDetails?.(item.id, { [field]: e.target.value } as Partial<UploadDetails>);
  const id = (field: string) => `upload-${field}-${item.id}`;

  return (
    <div className="space-y-5">
      {item.uploadError ? (
        <p
          role="alert"
          className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-xs font-medium text-rose-600 dark:text-rose-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{item.uploadError}</span>
        </p>
      ) : details && details.autoFilled.length > 0 ? (
        <p className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 text-xs text-violet-700 dark:text-violet-300">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>
            Đã tự điền {details.autoFilled.length} trường từ trang đầu văn bản (quốc hiệu, số hiệu, ngày, đơn
            vị). Trường gắn nhãn <strong className="font-semibold">Tự điền</strong> cần được kiểm tra lại.
          </span>
        </p>
      ) : (
        <p className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-xs text-[#0756B5] dark:text-blue-300">
          <Info className="w-4 h-4 shrink-0" />
          <span>
            Metadata của tệp <strong className="font-semibold">{item.name}</strong>. Tài liệu được đưa vào
            hàng chờ xử lý ngay sau khi tải lên.
          </span>
        </p>
      )}

      <fieldset className="space-y-4">
        <legend className={LEGEND_CLASS}>Định danh</legend>
        <div>
          <label htmlFor={titleId} className={LABEL_CLASS}>
            Tiêu đề hiển thị <span className="text-rose-500">*</span>
            {auto("title") && <AutoFilled />}
          </label>
          <input
            id={titleId}
            type="text"
            value={item.title}
            onChange={set("title")}
            maxLength={TITLE_MAX_LENGTH}
            placeholder="Ví dụ: Quy định miễn giảm học phí cho sinh viên"
            disabled={disabled}
            aria-invalid={titleMissing}
            aria-describedby={titleMissing ? `${titleId}-error` : undefined}
            className={`${INPUT_CLASS} ${titleMissing ? "border-rose-400 focus:ring-rose-300/40 focus:border-rose-500" : ""}`}
          />
          {titleMissing && (
            <p id={`${titleId}-error`} className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
              Vui lòng nhập tiêu đề cho tài liệu.
            </p>
          )}
        </div>
        {details && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor={id("number")} className={LABEL_CLASS}>
                Số hiệu {auto("docNumber") && <AutoFilled />}
              </label>
              <input
                id={id("number")}
                type="text"
                value={details.docNumber}
                onChange={setDetail("docNumber")}
                placeholder="3863/TB-ĐHĐL"
                disabled={disabled}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor={id("type")} className={LABEL_CLASS}>
                Loại văn bản <span className="text-rose-500">*</span> {auto("docType") && <AutoFilled />}
              </label>
              <select
                id={id("type")}
                value={details.docType}
                onChange={setDetail("docType")}
                disabled={disabled}
                className={`${INPUT_CLASS} cursor-pointer`}
              >
                {UPLOAD_DOC_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        <div className={details ? "grid grid-cols-1 sm:grid-cols-2 gap-4" : "sm:max-w-sm"}>
          <div>
            <label htmlFor={`upload-category-${item.id}`} className={LABEL_CLASS}>
              Danh mục <span className="text-rose-500">*</span>
            </label>
            <select
              id={`upload-category-${item.id}`}
              value={item.categoryId}
              onChange={set("categoryId")}
              disabled={disabled || categories.length === 0}
              className={`${INPUT_CLASS} cursor-pointer`}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          {details && (
            <div>
              <label htmlFor={id("issuer")} className={LABEL_CLASS}>
                Đơn vị ban hành {auto("issuer") && <AutoFilled />}
              </label>
              <select
                id={id("issuer")}
                value={details.issuer}
                onChange={setDetail("issuer")}
                disabled={disabled}
                className={`${INPUT_CLASS} cursor-pointer`}
              >
                {UPLOAD_ISSUERS.map((issuer) => (
                  <option key={issuer} value={issuer}>
                    {issuer}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </fieldset>

      {details && (
        <fieldset className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
          <legend className={`${LEGEND_CLASS} float-left w-full`}>Thời gian hiệu lực</legend>
          <div className="clear-both grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor={id("issued")} className={LABEL_CLASS}>
                Ngày ban hành {auto("issuedAt") && <AutoFilled />}
              </label>
              <input id={id("issued")} type="text" value={details.issuedAt} onChange={setDetail("issuedAt")} placeholder="dd/mm/yyyy" disabled={disabled} className={INPUT_CLASS} />
            </div>
            <div>
              <label htmlFor={id("from")} className={LABEL_CLASS}>
                Hiệu lực từ <span className="text-rose-500">*</span> {auto("validFrom") && <AutoFilled />}
              </label>
              <input id={id("from")} type="text" value={details.validFrom} onChange={setDetail("validFrom")} placeholder="dd/mm/yyyy" disabled={disabled} className={INPUT_CLASS} />
            </div>
            <div>
              <label htmlFor={id("to")} className={LABEL_CLASS}>
                Hiệu lực đến / hạn nộp {auto("validTo") && <AutoFilled />}
              </label>
              <input
                id={id("to")}
                type="text"
                value={details.noExpiry ? "" : details.validTo}
                onChange={setDetail("validTo")}
                placeholder={details.noExpiry ? "Không thời hạn" : "dd/mm/yyyy"}
                disabled={disabled || details.noExpiry}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={details.noExpiry}
              onChange={(e) => onChangeDetails?.(item.id, { noExpiry: e.target.checked })}
              disabled={disabled}
              className="h-4 w-4 rounded accent-[#0866F5]"
            />
            Không thời hạn
          </label>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Sau ngày hết hiệu lực, chunk của văn bản tự động bị loại khỏi kết quả truy xuất (vector vẫn được giữ).
          </p>
        </fieldset>
      )}

      {details && (
        <fieldset className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
          <legend className={`${LEGEND_CLASS} float-left w-full`}>Phạm vi &amp; liên kết</legend>
          <div className="clear-both">
            <label htmlFor={id("audience")} className={LABEL_CLASS}>
              Đối tượng áp dụng
            </label>
            <input
              id={id("audience")}
              type="text"
              value={details.audienceText}
              onChange={setDetail("audienceText")}
              placeholder="Sinh viên đại học chính quy, Năm 2, 3, 4"
              disabled={disabled}
              className={INPUT_CLASS}
            />
          </div>
          <div role="radiogroup" aria-label="Phạm vi truy cập" className="flex flex-wrap gap-4 text-xs font-medium text-slate-700 dark:text-slate-200">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Phạm vi truy cập</span>
            {(
              [
                ["public", "Công khai cho chatbot"],
                ["internal", "Chỉ nội bộ"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name={id("visibility")}
                  checked={details.visibility === value}
                  onChange={() => onChangeDetails?.(item.id, { visibility: value })}
                  disabled={disabled}
                  className="accent-[#0866F5]"
                />
                {label}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor={id("replaces")} className={LABEL_CLASS}>
                Thay thế cho văn bản
              </label>
              <select
                id={id("replaces")}
                value={details.replaces}
                onChange={setDetail("replaces")}
                disabled={disabled}
                className={`${INPUT_CLASS} cursor-pointer`}
              >
                <option value="">Không thay thế văn bản nào</option>
                {replaceOptions.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
              {details.replaces && (
                <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Văn bản cũ sẽ chuyển sang “Ngừng sử dụng” khi bản này index xong.
                </p>
              )}
            </div>
            <div>
              <label htmlFor={id("attachments")} className={LABEL_CLASS}>
                Tệp đính kèm liên quan
              </label>
              <input
                id={id("attachments")}
                type="text"
                value={details.attachmentsText}
                onChange={setDetail("attachmentsText")}
                placeholder="Don_xin_cap_hoc_bong_EVN.docx"
                disabled={disabled}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Chatbot gửi link tải biểu mẫu khi trả lời về văn bản này.
              </p>
            </div>
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
        <legend className={`${LEGEND_CLASS} float-left w-full`}>Mô tả &amp; từ khóa</legend>
        <div className="clear-both">
          <label htmlFor={`upload-description-${item.id}`} className={LABEL_CLASS}>
            Mô tả
          </label>
          <textarea
            id={`upload-description-${item.id}`}
            value={item.description}
            onChange={set("description")}
            rows={3}
            placeholder="Tóm tắt nội dung, phạm vi áp dụng của văn bản"
            disabled={disabled}
            className={`${INPUT_CLASS} h-auto py-2.5 resize-y`}
          />
        </div>
        <div>
          <label htmlFor={`upload-keywords-${item.id}`} className={LABEL_CLASS}>
            Từ khóa
          </label>
          <input
            id={`upload-keywords-${item.id}`}
            type="text"
            value={item.keywordsText}
            onChange={set("keywordsText")}
            placeholder="học phí, miễn giảm, chính sách"
            disabled={disabled}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Ngăn cách bằng dấu phẩy; dùng để tìm kiếm tài liệu trong trang quản trị.
          </p>
        </div>
      </fieldset>

      {details && (
        <fieldset className="space-y-3 pt-5 border-t border-slate-100 dark:border-slate-800">
          <legend className={`${LEGEND_CLASS} float-left w-full`}>Sau khi tải lên</legend>
          {(
            [
              ["review", "Gửi kiểm duyệt trước khi index", "Mặc định của danh mục · người duyệt: Phòng CTSV"],
              ["run", "Chạy pipeline ngay", "Dùng cấu hình mặc định: chunk theo Chương / Điều / Khoản"],
            ] as const
          ).map(([value, label, note]) => (
            <label key={value} className="clear-both flex items-start gap-2.5 cursor-pointer">
              <input
                type="radio"
                name={id("after")}
                checked={details.afterUpload === value}
                onChange={() => onChangeDetails?.(item.id, { afterUpload: value })}
                disabled={disabled}
                className="mt-0.5 accent-[#0866F5]"
              />
              <span className="flex flex-col">
                <span className="text-xs font-semibold text-[#07164F] dark:text-white">{label}</span>
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{note}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
