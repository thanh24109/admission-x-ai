"use client";

import React, { useState, useEffect } from "react";
import {
  Save,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  GripVertical,
  HelpCircle,
  ShieldCheck,
  Search,
  CheckCircle2,
  Sliders,
  Check,
  Loader2,
  Info,
} from "lucide-react";
import { KnowledgeSource, RetrievalConfig } from "@/types/aiConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface SourcePriorityPanelProps {
  sources: KnowledgeSource[];
  retrievalConfig: RetrievalConfig;
  onSaveSources: (orderedSources: KnowledgeSource[]) => Promise<void>;
  onSaveRetrievalConfig: (config: RetrievalConfig) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  isSaving?: boolean;
}

export function SourcePriorityPanel({
  sources,
  retrievalConfig,
  onSaveSources,
  onSaveRetrievalConfig,
  onResetDefaults,
  isSaving = false,
}: SourcePriorityPanelProps) {
  // Local state for reordering & editing
  const [orderedSources, setOrderedSources] = useState<KnowledgeSource[]>([]);
  const [config, setConfig] = useState<RetrievalConfig>(retrievalConfig);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    setOrderedSources(
      [...sources].sort((a, b) => a.priority - b.priority)
    );
  }, [sources]);

  useEffect(() => {
    setConfig(retrievalConfig);
  }, [retrievalConfig]);

  // Reorder helpers
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...orderedSources];
    const temp = newItems[index - 1];
    newItems[index - 1] = newItems[index];
    newItems[index] = temp;

    // re-index priorities
    newItems.forEach((item, idx) => {
      item.priority = idx + 1;
    });

    setOrderedSources(newItems);
    setHasUnsavedChanges(true);
  };

  const handleMoveDown = (index: number) => {
    if (index === orderedSources.length - 1) return;
    const newItems = [...orderedSources];
    const temp = newItems[index + 1];
    newItems[index + 1] = newItems[index];
    newItems[index] = temp;

    // re-index priorities
    newItems.forEach((item, idx) => {
      item.priority = idx + 1;
    });

    setOrderedSources(newItems);
    setHasUnsavedChanges(true);
  };

  const handleTogglePrioritySource = (id: string, isEnabled: boolean) => {
    const updated = orderedSources.map((s) =>
      s.id === id ? { ...s, isEnabled, status: isEnabled ? ("active" as const) : ("inactive" as const) } : s
    );
    setOrderedSources(updated);
    setHasUnsavedChanges(true);
  };

  // Rule checkbox toggle
  const handleRuleToggle = (ruleKey: keyof typeof config.rules) => {
    setConfig((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [ruleKey]: !prev.rules[ruleKey],
      },
    }));
    setHasUnsavedChanges(true);
  };

  const handleSaveAll = async () => {
    await Promise.all([
      onSaveSources(orderedSources),
      onSaveRetrievalConfig(config),
    ]);
    setHasUnsavedChanges(false);
  };

  const handleReset = async () => {
    await onResetDefaults();
    setHasUnsavedChanges(false);
  };

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-5 border-b border-[#E3ECF8] dark:border-[#1E3048] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#07164F] dark:text-white">
            Cấu hình chiến lược tư vấn & truy xuất
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Xác định trọng số ưu tiên nguồn tri thức và quy chuẩn thuật toán tìm kiếm RAG
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={isSaving}
            className="h-8 text-xs border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSaveAll}
            disabled={isSaving}
            className="h-8 px-3.5 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-xs flex items-center gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Lưu thay đổi</span>
          </Button>
        </div>
      </div>

      {hasUnsavedChanges && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/40 px-5 py-2 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Bạn có thay đổi thứ tự ưu tiên hoặc tham số truy xuất chưa được lưu.</span>
          </div>
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            Chưa lưu
          </span>
        </div>
      )}

      {/* Main Content Sections */}
      <div className="p-6 overflow-y-auto space-y-7 max-h-[640px] no-scrollbar">
        {/* PHẦN A: THỨ TỰ ƯU TIÊN TƯ VẤN */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-[#07164F] dark:text-white uppercase tracking-wider">
                A. Thứ tự ưu tiên tư vấn
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Chatbot sẽ ưu tiên tìm kiếm và tham chiếu tri thức theo thứ tự từ trên xuống dưới.
              </p>
            </div>
            <span className="text-[10px] text-slate-400 font-medium bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
              Dùng mũi tên để đổi thứ hạng
            </span>
          </div>

          <div className="space-y-2">
            {orderedSources.map((item, idx) => (
              <div
                key={item.id}
                className={cn(
                  "flex items-center justify-between p-3 rounded-xl border transition-all",
                  item.isEnabled
                    ? "bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800"
                    : "bg-slate-100/50 dark:bg-slate-900/20 border-slate-200/50 dark:border-slate-800/40 opacity-60"
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-6 h-6 rounded-md bg-[#0866F5] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#07164F] dark:text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      {item.typeLabel} • {item.description}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-3">
                  {/* Up / Down buttons */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={idx === 0}
                    onClick={() => handleMoveUp(idx)}
                    className="h-7 w-7 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 rounded-lg"
                    title="Di chuyển lên"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={idx === orderedSources.length - 1}
                    onClick={() => handleMoveDown(idx)}
                    className="h-7 w-7 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 rounded-lg"
                    title="Di chuyển xuống"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </Button>

                  {/* Toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.isEnabled}
                    onClick={() => handleTogglePrioritySource(item.id, !item.isEnabled)}
                    className={cn(
                      "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ml-1",
                      item.isEnabled ? "bg-[#0866F5]" : "bg-slate-300 dark:bg-slate-700"
                    )}
                  >
                    <span
                      className={cn(
                        "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                        item.isEnabled ? "translate-x-4" : "translate-x-0"
                      )}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PHẦN B: THAM SỐ TRUY XUẤT */}
        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-xs font-bold text-[#07164F] dark:text-white uppercase tracking-wider">
              B. Tham số truy xuất (Retrieval Settings)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tinh chỉnh độ nhạy và số lượng đoạn văn bản trích xuất từ cơ sở dữ liệu Vector
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. Similarity Threshold */}
            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071326]/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Similarity Threshold (Ngưỡng tương đồng)
                  </Label>
                  <span
                    title="Ngưỡng tương đồng cosine tối thiểu giữa vector câu hỏi và vector đoạn văn bản để được coi là phù hợp (0.0 đến 1.0)."
                    className="text-slate-400 hover:text-slate-600 cursor-help"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.similarityThreshold}
                  onChange={(e) => {
                    setConfig((prev) => ({
                      ...prev,
                      similarityThreshold: parseFloat(e.target.value) || 0,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="w-16 h-7 text-xs text-right font-mono"
                />
              </div>

              <input
                type="range"
                min="0.3"
                max="0.95"
                step="0.05"
                value={config.similarityThreshold}
                onChange={(e) => {
                  setConfig((prev) => ({
                    ...prev,
                    similarityThreshold: parseFloat(e.target.value),
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0.3 (Nới lỏng)</span>
                <span>Khuyên dùng: 0.75</span>
                <span>0.95 (Nghiêm ngặt)</span>
              </div>
            </div>

            {/* 2. Top K */}
            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071326]/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Top K (Số đoạn trích xuất)
                  </Label>
                  <span
                    title="Số lượng đoạn văn bản (chunks) liên quan nhất được lấy ra để đưa vào ngữ cảnh LLM."
                    className="text-slate-400 hover:text-slate-600 cursor-help"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={config.topK}
                  onChange={(e) => {
                    setConfig((prev) => ({
                      ...prev,
                      topK: parseInt(e.target.value, 10) || 1,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="w-16 h-7 text-xs text-right font-mono"
                />
              </div>

              <input
                type="range"
                min="1"
                max="15"
                step="1"
                value={config.topK}
                onChange={(e) => {
                  setConfig((prev) => ({
                    ...prev,
                    topK: parseInt(e.target.value, 10),
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>1 đoạn</span>
                <span>Mặc định: 5</span>
                <span>15 đoạn</span>
              </div>
            </div>

            {/* 3. Retrieval Mode */}
            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071326]/30">
              <div className="flex items-center gap-1.5">
                <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                  Retrieval Mode (Chế độ tìm kiếm)
                </Label>
                <span
                  title="Phương thức tìm kiếm kết hợp giữa vector ngữ nghĩa và từ khóa truyền thống để đạt độ chính xác cao nhất."
                  className="text-slate-400 hover:text-slate-600 cursor-help"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </span>
              </div>
              <select
                value={config.retrievalMode}
                onChange={(e) => {
                  setConfig((prev) => ({
                    ...prev,
                    retrievalMode: e.target.value as "hybrid" | "semantic" | "keyword",
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full h-8 px-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="hybrid">Hybrid Search (Dense Semantic + Sparse BM25) [Khuyên dùng]</option>
                <option value="semantic">Dense Semantic Search (Vector Embedding thuần túy)</option>
                <option value="keyword">Keyword Search (BM25 Từ khóa truyền thống)</option>
              </select>
              <p className="text-[10px] text-slate-400">
                Hybrid Search tối ưu tốt nhất cho cả câu hỏi học vụ tổng quát lẫn tra cứu mã môn học/số quyết định cụ thể.
              </p>
            </div>

            {/* 4. Minimum Evidence Score */}
            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071326]/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Minimum Evidence Score
                  </Label>
                  <span
                    title="Điểm tin cậy bằng chứng tối thiểu để câu trả lời được phép trích dẫn thông tin chính thức."
                    className="text-slate-400 hover:text-slate-600 cursor-help"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.minEvidenceScore}
                  onChange={(e) => {
                    setConfig((prev) => ({
                      ...prev,
                      minEvidenceScore: parseFloat(e.target.value) || 0,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="w-16 h-7 text-xs text-right font-mono"
                />
              </div>

              <input
                type="range"
                min="0.2"
                max="0.9"
                step="0.05"
                value={config.minEvidenceScore}
                onChange={(e) => {
                  setConfig((prev) => ({
                    ...prev,
                    minEvidenceScore: parseFloat(e.target.value),
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0.2</span>
                <span>Mặc định: 0.6</span>
                <span>0.9</span>
              </div>
            </div>
          </div>
        </div>

        {/* PHẦN C: QUY TẮC SỬ DỤNG NGUỒN */}
        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-xs font-bold text-[#07164F] dark:text-white uppercase tracking-wider">
              C. Quy tắc sử dụng nguồn (RAG Guardrails)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Thiết lập các ràng buộc an toàn để ngăn chặn hiện tượng ảo giác (Hallucination)
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: "prioritizeIndexedDocs" as const,
                title: "Ưu tiên tài liệu học vụ đã index",
                desc: "Luôn đặt trọng số cao nhất cho các văn bản chính thức của Trường Đại học Điện lực.",
              },
              {
                key: "requireCitations" as const,
                title: "Yêu cầu trích dẫn nguồn khi sử dụng RAG",
                desc: "Bắt buộc câu trả lời phải kèm tên văn bản quyết định và số trang/điều khoản cụ thể.",
              },
              {
                key: "preventHallucination" as const,
                title: "Không tạo câu trả lời thiếu căn cứ (Strict Groundedness)",
                desc: "Chặn mô hình tự suy diễn thông tin khi tài liệu không đề cập rõ ràng.",
              },
              {
                key: "allowFaqFallback" as const,
                title: "Cho phép fallback sang FAQ",
                desc: "Nếu không tìm thấy tài liệu chính xác trong RAG, kiểm tra câu trả lời tương đương trong thư viện FAQ.",
              },
              {
                key: "notifyWhenNoDocFound" as const,
                title: "Thông báo khi không tìm thấy tài liệu phù hợp",
                desc: "Cung cấp lời xin lỗi nhã nhặn và hướng dẫn sinh viên liên hệ trực tiếp phòng ban phụ trách.",
              },
            ].map((rule) => {
              const checked = config.rules[rule.key];
              return (
                <div
                  key={rule.key}
                  onClick={() => handleRuleToggle(rule.key)}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#071326]/30 flex items-start gap-3 cursor-pointer hover:border-blue-200 dark:hover:border-blue-900/50 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {}} // handled by wrapper click
                    className="w-4 h-4 text-[#0866F5] rounded border-slate-300 mt-0.5 focus:ring-[#0866F5]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#07164F] dark:text-white block">
                      {rule.title}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
                      {rule.desc}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

