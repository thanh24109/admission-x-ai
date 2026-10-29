import React from "react";
import { FlaskConical } from "lucide-react";

interface SampleDataNoticeProps {
  /** What on the page is a sample; defaults to the pipeline tabs of a document. */
  message?: string;
}

const DEFAULT_MESSAGE =
  "Số liệu pipeline, chunk và nhật ký trên trang này là mẫu; chúng sẽ lấy từ API khi pipeline được kết nối.";

/** Marks screens that show sample data while the pipeline API does not exist. */
export function SampleDataNotice({ message = DEFAULT_MESSAGE }: SampleDataNoticeProps) {
  return (
    <p className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-700 dark:text-amber-300">
      <FlaskConical className="w-4 h-4 shrink-0" />
      <span>
        <strong className="font-semibold">Dữ liệu minh họa.</strong> {message}
      </span>
    </p>
  );
}
