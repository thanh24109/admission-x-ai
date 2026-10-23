"use client";

import React, { useState } from "react";
import { FileText, Copy, Check, Download, Search, Layers } from "lucide-react";
import { SAMPLE_CHUNKS_KDOC_14 } from "@/data/documentChunksMock";

interface DocumentExtractedTabProps {
  documentTitle: string;
}

export function DocumentExtractedTab({ documentTitle }: DocumentExtractedTabProps) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [searchWord, setSearchWord] = useState("");

  const allText = SAMPLE_CHUNKS_KDOC_14.map(
    (c) => `=== [TRANG ${c.pageNumber} - CHUNK #${c.chunkIndex}] ===\n${c.content}\n`
  ).join("\n");

  const handleCopyAll = () => {
    navigator.clipboard.writeText(allText);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([allText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${documentTitle.replace(/\.pdf$/i, "")}_extracted.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div>
          <h3 className="font-extrabold text-base text-[#07164F] dark:text-white">
            Nội dung văn bản đã bóc tách (Raw Extracted Text)
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Toàn văn bản được parser PDF trích xuất nguyên trạng trước khi chia nhỏ thành các chunk
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shadow-xs"
          >
            {copiedAll ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-600">Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép toàn bộ</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs font-bold transition-colors shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải tệp .TXT</span>
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#071328] border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap max-h-[600px] overflow-y-auto scrollbar-thin select-text">
        {allText}
      </div>
    </div>
  );
}
