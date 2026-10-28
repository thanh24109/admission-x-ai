"use client";

import React from "react";
import { AlertCircle, Info } from "lucide-react";
import { CategoryOption, UploadQueueItem } from "@/types/knowledgeDocument";
import { TITLE_MAX_LENGTH } from "@/lib/knowledgeDocuments";

type MetadataField = "title" | "categoryId" | "description" | "keywordsText";

interface UploadMetadataFormProps {
  item: UploadQueueItem;
  categories: CategoryOption[];
  titleMissing: boolean;
  onChange: (id: string, field: MetadataField, value: string) => void;
  disabled?: boolean;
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
  disabled = false,
}: UploadMetadataFormProps) {
  const titleId = `upload-title-${item.id}`;
  const set = (field: MetadataField) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => onChange(item.id, field, e.target.value);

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
        <div className="sm:max-w-sm">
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
      </fieldset>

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
    </div>
  );
}
