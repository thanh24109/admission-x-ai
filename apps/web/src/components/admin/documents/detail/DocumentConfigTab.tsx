"use client";

import React from "react";
import { Sliders, Cpu, Database, Scissors, ShieldAlert } from "lucide-react";
import { DocumentProcessingDetails } from "@/types/documentProcessing";

interface DocumentConfigTabProps {
  metadata: DocumentProcessingDetails["metadata"];
}

export function DocumentConfigTab({ metadata }: DocumentConfigTabProps) {
  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-6 transition-colors">
      <div className="border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <h3 className="font-extrabold text-base text-[#07164F] dark:text-white">
          Cấu hình tham số RAG Pipeline (Document-Level Config)
        </h3>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
          Các siêu tham số được áp dụng cho quy trình bóc tách, chia đoạn và vector hóa tài liệu này
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Panel 1: Chunking parameters */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0c1c38] border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#0866F5]" />
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Chiến lược phân mảnh (Chunking Strategy)
            </h4>
          </div>

          <div className="space-y-2 text-xs divide-y divide-slate-200/60 dark:divide-slate-800/60">
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Thuật toán:</span>
              <strong className="font-mono text-[#0866F5]">RecursiveCharacterTextSplitter</strong>
            </div>
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Chunk Size (Kích thước):</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {metadata.chunkSize} tokens
              </span>
            </div>
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Chunk Overlap (Độ gối đầu):</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {metadata.chunkOverlap} tokens
              </span>
            </div>
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Dấu phân đoạn (Separators):</span>
              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                [&quot;\n\n&quot;, &quot;\n&quot;, &quot;. &quot;, &quot; &quot;]
              </span>
            </div>
          </div>
        </div>

        {/* Panel 2: Vector & Embedding Model */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0c1c38] border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-purple-600" />
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Mô hình Vector & Embedding
            </h4>
          </div>

          <div className="space-y-2 text-xs divide-y divide-slate-200/60 dark:divide-slate-800/60">
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Model Embedding:</span>
              <strong className="font-mono text-purple-600 dark:text-purple-400">
                {metadata.embeddingModel}
              </strong>
            </div>
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Số chiều (Dimensions):</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {metadata.embeddingDimensions} dimensions
              </span>
            </div>
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Vector Collection:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {metadata.vectorCollection}
              </span>
            </div>
            <div className="pt-2 flex justify-between">
              <span className="text-slate-500">Khoảng cách tương đồng:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                Cosine Similarity (HNSW index)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
