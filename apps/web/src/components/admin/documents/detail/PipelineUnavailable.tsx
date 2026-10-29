import React from "react";
import { Workflow } from "lucide-react";
import { DETAIL_CARD } from "./detailStyles";

interface PipelineUnavailableProps {
  title: string;
  description?: string;
}

/** Shown in the pipeline tabs of documents from the API: the pipeline has no endpoint yet. */
export function PipelineUnavailable({
  title,
  description = "Pipeline trích xuất, phân đoạn và embedding chưa được kết nối với kho tài liệu, nên chưa có dữ liệu cho tài liệu này.",
}: PipelineUnavailableProps) {
  return (
    <div className={`${DETAIL_CARD} flex flex-col items-center text-center px-6 py-12`}>
      <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
        <Workflow className="w-6 h-6" />
      </div>
      <h2 className="text-sm font-bold text-[#07164F] dark:text-white">{title}</h2>
      <p className="mt-1 max-w-md text-xs text-[#64748B] dark:text-[#94A3B8]">{description}</p>
    </div>
  );
}
