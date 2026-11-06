"use client";

import React, { useState, useEffect } from "react";
import {
  Save,
  RotateCcw,
  Star,
  HelpCircle,
  Sliders,
  ShieldAlert,
  Gauge,
  SlidersHorizontal,
  Zap,
  Info,
  X,
  Plus,
  Loader2,
} from "lucide-react";
import {
  AIModel,
  InferenceParams,
  LimitsAndPerformance,
  AdvancedOptions,
} from "@/types/aiConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface ModelConfigPanelProps {
  model: AIModel | null;
  allModels: AIModel[];
  onSaveModel: (updatedModel: AIModel) => Promise<void>;
  onSetDefault: (model: AIModel) => Promise<void>;
  isSaving?: boolean;
}

export function ModelConfigPanel({
  model,
  allModels,
  onSaveModel,
  onSetDefault,
  isSaving = false,
}: ModelConfigPanelProps) {
  const [activeTab, setActiveTab] = useState<"inference" | "limits" | "advanced">(
    "inference"
  );

  // Local state for editing
  const [inferenceParams, setInferenceParams] = useState<InferenceParams>({
    temperature: 0.3,
    topP: 0.9,
    maxOutputTokens: 2048,
    frequencyPenalty: 0.0,
    presencePenalty: 0.0,
  });

  const [limits, setLimits] = useState<LimitsAndPerformance>({
    requestTimeoutSec: 60,
    maxRetries: 3,
    maxConcurrentRequests: 5,
    streaming: true,
    maxInputTokens: 8192,
  });

  const [advanced, setAdvanced] = useState<AdvancedOptions>({
    responseFormat: "text",
    seed: null,
    stopSequences: [],
    systemInstructionOverride: true,
    fallbackModelId: null,
  });

  const [stopSeqInput, setStopSeqInput] = useState("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Reset form whenever active model changes
  useEffect(() => {
    if (model) {
      setInferenceParams(model.inferenceParams);
      setLimits(model.limitsAndPerformance);
      setAdvanced(model.advancedOptions);
      setHasUnsavedChanges(false);
      setValidationErrors({});
    }
  }, [model]);

  if (!model) {
    return (
      <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl p-12 text-center flex flex-col items-center justify-center min-h-[500px]">
        <Sliders className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
          Chưa chọn mô hình nào
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm">
          Vui lòng chọn một mô hình từ danh sách bên trái để xem và chỉnh sửa cấu hình chi tiết.
        </p>
      </div>
    );
  }

  // Handle adding stop sequence tag
  const handleAddStopSeq = () => {
    const val = stopSeqInput.trim();
    if (val && !advanced.stopSequences.includes(val)) {
      setAdvanced((prev) => ({
        ...prev,
        stopSequences: [...prev.stopSequences, val],
      }));
      setStopSeqInput("");
      setHasUnsavedChanges(true);
    }
  };

  const handleRemoveStopSeq = (seq: string) => {
    setAdvanced((prev) => ({
      ...prev,
      stopSequences: prev.stopSequences.filter((s) => s !== seq),
    }));
    setHasUnsavedChanges(true);
  };

  // Reset to model initial state
  const handleResetToCurrent = () => {
    setInferenceParams(model.inferenceParams);
    setLimits(model.limitsAndPerformance);
    setAdvanced(model.advancedOptions);
    setHasUnsavedChanges(false);
    setValidationErrors({});
  };

  // Validation before saving
  const handleSave = async () => {
    const errors: Record<string, string> = {};

    if (inferenceParams.temperature < 0 || inferenceParams.temperature > 2) {
      errors.temperature = "Temperature phải nằm trong khoảng 0.0 - 2.0";
    }
    if (inferenceParams.topP < 0 || inferenceParams.topP > 1) {
      errors.topP = "Top P phải nằm trong khoảng 0.0 - 1.0";
    }
    if (
      inferenceParams.maxOutputTokens <= 0 ||
      inferenceParams.maxOutputTokens > model.maxOutputTokensLimit
    ) {
      errors.maxOutputTokens = `Max Output Tokens phải từ 1 đến ${model.maxOutputTokensLimit}`;
    }
    if (
      inferenceParams.frequencyPenalty < -2 ||
      inferenceParams.frequencyPenalty > 2
    ) {
      errors.frequencyPenalty = "Frequency penalty phải từ -2.0 đến 2.0";
    }
    if (
      inferenceParams.presencePenalty < -2 ||
      inferenceParams.presencePenalty > 2
    ) {
      errors.presencePenalty = "Presence penalty phải từ -2.0 đến 2.0";
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setValidationErrors({});
    const updated: AIModel = {
      ...model,
      inferenceParams,
      limitsAndPerformance: limits,
      advancedOptions: advanced,
    };

    await onSaveModel(updated);
    setHasUnsavedChanges(false);
  };

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-5 border-b border-[#E3ECF8] dark:border-[#1E3048] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/40 flex items-center justify-center text-[#0866F5] dark:text-blue-400 font-bold shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-[#07164F] dark:text-white">
                {model.name}
              </h1>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                ({model.modelId})
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-semibold",
                  model.isActive
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                )}
              >
                {model.isActive ? "Hoạt động" : "Tạm dừng"}
              </span>
              {model.isDefault && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40">
                  <Star className="w-2.5 h-2.5 fill-current" />
                  <span>Mặc định</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Nhà cung cấp: <span className="font-semibold text-slate-700 dark:text-slate-300">{model.providerLabel}</span> • Cập nhật: {model.updatedAt}
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {!model.isDefault && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSetDefault(model)}
              className="h-8 text-xs border-slate-200 dark:border-slate-700 hover:text-amber-600 dark:hover:text-amber-400 gap-1.5"
            >
              <Star className="w-3.5 h-3.5" />
              <span>Đặt làm mặc định</span>
            </Button>
          )}

          {hasUnsavedChanges && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetToCurrent}
              className="h-8 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Khôi phục</span>
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={handleSave}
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

      {/* Unsaved changes banner */}
      {hasUnsavedChanges && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/40 px-5 py-2 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Bạn có thay đổi cấu hình chưa được lưu. Hãy bấm &quot;Lưu thay đổi&quot; để áp dụng.</span>
          </div>
          <button
            type="button"
            onClick={handleResetToCurrent}
            className="text-[11px] underline font-medium hover:text-amber-900"
          >
            Hủy thay đổi
          </button>
        </div>
      )}

      {/* Tabs Header */}
      <div className="flex items-center border-b border-[#E3ECF8] dark:border-[#1E3048] px-5 bg-slate-50/50 dark:bg-[#071326]/50">
        <button
          type="button"
          onClick={() => setActiveTab("inference")}
          className={cn(
            "flex items-center gap-2 py-3 px-3 text-xs font-semibold border-b-2 transition-colors",
            activeTab === "inference"
              ? "border-[#0866F5] text-[#0866F5]"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          )}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Tham số suy luận</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("limits")}
          className={cn(
            "flex items-center gap-2 py-3 px-3 text-xs font-semibold border-b-2 transition-colors",
            activeTab === "limits"
              ? "border-[#0866F5] text-[#0866F5]"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          )}
        >
          <Gauge className="w-3.5 h-3.5" />
          <span>Giới hạn & hiệu năng</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("advanced")}
          className={cn(
            "flex items-center gap-2 py-3 px-3 text-xs font-semibold border-b-2 transition-colors",
            activeTab === "advanced"
              ? "border-[#0866F5] text-[#0866F5]"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          )}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Tùy chọn nâng cao</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="p-6 overflow-y-auto max-h-[620px] no-scrollbar">
        {/* TAB 1: THAM SỐ SUY LUẬN */}
        {activeTab === "inference" && (
          <div className="space-y-6 max-w-2xl">
            {/* Field 1: Temperature */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Temperature (Nhiệt độ sáng tạo)
                  </Label>
                  <span
                    title="Kiểm soát độ ngẫu nhiên của câu trả lời. 0.0 giúp trả lời chính xác, bám sát văn bản; giá trị cao tăng tính đa dạng từ ngữ."
                    className="text-slate-400 hover:text-slate-600 cursor-help"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="0"
                  max="2"
                  step="0.05"
                  value={inferenceParams.temperature}
                  onChange={(e) => {
                    setInferenceParams((prev) => ({
                      ...prev,
                      temperature: parseFloat(e.target.value) || 0,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="w-20 h-7 text-xs text-right font-mono"
                />
              </div>

              <input
                type="range"
                min="0"
                max="2"
                step="0.05"
                value={inferenceParams.temperature}
                onChange={(e) => {
                  setInferenceParams((prev) => ({
                    ...prev,
                    temperature: parseFloat(e.target.value),
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0.0 (Chính xác, bám sát RAG)</span>
                <span>Mặc định: 0.3</span>
                <span>2.0 (Sáng tạo cao)</span>
              </div>
              {validationErrors.temperature && (
                <p className="text-[11px] text-rose-500 font-medium">{validationErrors.temperature}</p>
              )}
            </div>

            {/* Field 2: Top P */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Top P (Nucleus Sampling)
                  </Label>
                  <span
                    title="Chỉ chọn từ ngữ nằm trong phân phối xác suất tích lũy Top P. Ví dụ 0.9 nghĩa là chỉ xem xét các từ chiếm 90% khả năng xảy ra."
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
                  value={inferenceParams.topP}
                  onChange={(e) => {
                    setInferenceParams((prev) => ({
                      ...prev,
                      topP: parseFloat(e.target.value) || 0,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="w-20 h-7 text-xs text-right font-mono"
                />
              </div>

              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={inferenceParams.topP}
                onChange={(e) => {
                  setInferenceParams((prev) => ({
                    ...prev,
                    topP: parseFloat(e.target.value),
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0.0 (Thu hẹp từ vựng)</span>
                <span>Mặc định: 0.9</span>
                <span>1.0 (Đầy đủ từ vựng)</span>
              </div>
              {validationErrors.topP && (
                <p className="text-[11px] text-rose-500 font-medium">{validationErrors.topP}</p>
              )}
            </div>

            {/* Field 3: Max Output Tokens */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                      Max Output Tokens
                    </Label>
                    <span
                      title="Số lượng token tối đa mà mô hình được phép sinh ra trong một câu trả lời. Giới hạn giúp kiểm soát chi phí và ngăn mô hình lặp vô hạn."
                      className="text-slate-400 hover:text-slate-600 cursor-help"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Giới hạn tối đa của {model.name}: {model.maxOutputTokensLimit.toLocaleString("vi-VN")} tokens
                  </p>
                </div>
                <Input
                  type="number"
                  min="256"
                  max={model.maxOutputTokensLimit}
                  step="128"
                  value={inferenceParams.maxOutputTokens}
                  onChange={(e) => {
                    setInferenceParams((prev) => ({
                      ...prev,
                      maxOutputTokens: parseInt(e.target.value, 10) || 0,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="w-28 h-8 text-xs text-right font-mono"
                />
              </div>
              {validationErrors.maxOutputTokens && (
                <p className="text-[11px] text-rose-500 font-medium">{validationErrors.maxOutputTokens}</p>
              )}
            </div>

            {/* Field 4: Frequency Penalty */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Frequency Penalty (Phạt lặp từ theo tần suất)
                  </Label>
                  <span
                    title="Giảm xác suất mô hình lặp lại các từ hoặc cụm từ đã xuất hiện nhiều lần trong văn bản sinh ra."
                    className="text-slate-400 hover:text-slate-600 cursor-help"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
                {model.supportedFeatures.frequencyPenalty ? (
                  <Input
                    type="number"
                    min="-2"
                    max="2"
                    step="0.1"
                    value={inferenceParams.frequencyPenalty}
                    onChange={(e) => {
                      setInferenceParams((prev) => ({
                        ...prev,
                        frequencyPenalty: parseFloat(e.target.value) || 0,
                      }));
                      setHasUnsavedChanges(true);
                    }}
                    className="w-20 h-7 text-xs text-right font-mono"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                    Không hỗ trợ
                  </span>
                )}
              </div>

              {model.supportedFeatures.frequencyPenalty ? (
                <>
                  <input
                    type="range"
                    min="-2"
                    max="2"
                    step="0.1"
                    value={inferenceParams.frequencyPenalty}
                    onChange={(e) => {
                      setInferenceParams((prev) => ({
                        ...prev,
                        frequencyPenalty: parseFloat(e.target.value),
                      }));
                      setHasUnsavedChanges(true);
                    }}
                    className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>-2.0 (Khuyến khích lặp)</span>
                    <span>0.0 (Không phạt)</span>
                    <span>2.0 (Chống lặp mạnh)</span>
                  </div>
                </>
              ) : (
                <p className="text-[11px] text-slate-400 italic">
                  Mô hình {model.name} hiện tại không hỗ trợ điều chỉnh Frequency Penalty trực tiếp.
                </p>
              )}
            </div>

            {/* Field 5: Presence Penalty */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-bold text-[#07164F] dark:text-white">
                    Presence Penalty (Phạt lặp chủ đề mới)
                  </Label>
                  <span
                    title="Khuyến khích mô hình đưa vào các ý niệm hoặc chủ đề mới thay vì loanh quanh ở các chủ đề cũ."
                    className="text-slate-400 hover:text-slate-600 cursor-help"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
                {model.supportedFeatures.presencePenalty ? (
                  <Input
                    type="number"
                    min="-2"
                    max="2"
                    step="0.1"
                    value={inferenceParams.presencePenalty}
                    onChange={(e) => {
                      setInferenceParams((prev) => ({
                        ...prev,
                        presencePenalty: parseFloat(e.target.value) || 0,
                      }));
                      setHasUnsavedChanges(true);
                    }}
                    className="w-20 h-7 text-xs text-right font-mono"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                    Không hỗ trợ
                  </span>
                )}
              </div>

              {model.supportedFeatures.presencePenalty ? (
                <>
                  <input
                    type="range"
                    min="-2"
                    max="2"
                    step="0.1"
                    value={inferenceParams.presencePenalty}
                    onChange={(e) => {
                      setInferenceParams((prev) => ({
                        ...prev,
                        presencePenalty: parseFloat(e.target.value),
                      }));
                      setHasUnsavedChanges(true);
                    }}
                    className="w-full accent-[#0866F5] h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>-2.0</span>
                    <span>0.0 (Mặc định)</span>
                    <span>2.0 (Mở rộng chủ đề)</span>
                  </div>
                </>
              ) : (
                <p className="text-[11px] text-slate-400 italic">
                  Mô hình {model.name} không hỗ trợ tham số Presence Penalty.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: GIỚI HẠN & HIỆU NĂNG */}
        {activeTab === "limits" && (
          <div className="space-y-5 max-w-2xl">
            {/* Context Window Info Card */}
            <div className="p-4 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                  Cửa sổ ngữ cảnh (Context Window)
                </span>
                <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">
                  Đặc tính kiến trúc phần cứng của mô hình (Read-only metadata)
                </p>
              </div>
              <div className="text-right">
                <span className="text-xl font-bold text-blue-900 dark:text-blue-200 font-mono">
                  {model.contextWindow.toLocaleString("vi-VN")}
                </span>
                <span className="text-[10px] text-blue-600 dark:text-blue-400 block font-medium">tokens</span>
              </div>
            </div>

            {/* Request Timeout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                    Request Timeout (Giây)
                  </Label>
                  <span title="Thời gian chờ tối đa phản hồi từ LLM trước khi hủy kết nối" className="text-slate-400 hover:text-slate-600 cursor-help">
                    <HelpCircle className="w-3 h-3" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="5"
                  max="300"
                  value={limits.requestTimeoutSec}
                  onChange={(e) => {
                    setLimits((prev) => ({
                      ...prev,
                      requestTimeoutSec: parseInt(e.target.value, 10) || 60,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                    Max Retries (Số lần thử lại)
                  </Label>
                  <span title="Số lần tự động gửi lại request khi gặp lỗi timeout hoặc rate-limit" className="text-slate-400 hover:text-slate-600 cursor-help">
                    <HelpCircle className="w-3 h-3" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="0"
                  max="5"
                  value={limits.maxRetries}
                  onChange={(e) => {
                    setLimits((prev) => ({
                      ...prev,
                      maxRetries: parseInt(e.target.value, 10) || 0,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Max Concurrent Requests & Max Input Tokens */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                    Max Concurrent Requests
                  </Label>
                  <span title="Số lượng request tối đa có thể xử lý song song trên model này" className="text-slate-400 hover:text-slate-600 cursor-help">
                    <HelpCircle className="w-3 h-3" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="1"
                  max="50"
                  value={limits.maxConcurrentRequests}
                  onChange={(e) => {
                    setLimits((prev) => ({
                      ...prev,
                      maxConcurrentRequests: parseInt(e.target.value, 10) || 1,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                    Max Input Tokens (Tokens đầu vào tối đa)
                  </Label>
                  <span title="Cắt ngắn context truy xuất nếu vượt quá số token đầu vào này" className="text-slate-400 hover:text-slate-600 cursor-help">
                    <HelpCircle className="w-3 h-3" />
                  </span>
                </div>
                <Input
                  type="number"
                  min="1000"
                  max={model.contextWindow}
                  step="1000"
                  value={limits.maxInputTokens}
                  onChange={(e) => {
                    setLimits((prev) => ({
                      ...prev,
                      maxInputTokens: parseInt(e.target.value, 10) || 8192,
                    }));
                    setHasUnsavedChanges(true);
                  }}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Streaming Toggle */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <Label className="text-xs font-bold text-[#07164F] dark:text-white block">
                  Streaming Response (Truyền tải dòng dữ liệu theo thời gian thực)
                </Label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Mô hình hiển thị từng từ câu trả lời ngay khi được tạo ra, mang lại trải nghiệm mượt mà cho sinh viên.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={limits.streaming}
                onClick={() => {
                  setLimits((prev) => ({ ...prev, streaming: !prev.streaming }));
                  setHasUnsavedChanges(true);
                }}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                  limits.streaming ? "bg-[#0866F5]" : "bg-slate-300 dark:bg-slate-700"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                    limits.streaming ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: TÙY CHỌN NÂNG CAO */}
        {activeTab === "advanced" && (
          <div className="space-y-5 max-w-2xl">
            {/* Response Format */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                Response Format (Định dạng phản hồi)
              </Label>
              <select
                value={advanced.responseFormat}
                onChange={(e) => {
                  setAdvanced((prev) => ({
                    ...prev,
                    responseFormat: e.target.value as "text" | "json_object" | "markdown",
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="text">Văn bản tự nhiên (Text / Markdown)</option>
                <option value="json_object" disabled={!model.supportedFeatures.jsonMode}>
                  JSON Object {model.supportedFeatures.jsonMode ? "" : "(Không hỗ trợ)"}
                </option>
                <option value="markdown">Markdown chuẩn hóa</option>
              </select>
            </div>

            {/* Seed */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                    Seed (Số hạt giống xác định)
                  </Label>
                  <span title="Dùng để tái tạo câu trả lời cố định khi kiểm thử benchmark" className="text-slate-400 hover:text-slate-600 cursor-help">
                    <HelpCircle className="w-3 h-3" />
                  </span>
                </div>
                {!model.supportedFeatures.seed && (
                  <span className="text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                    Không hỗ trợ
                  </span>
                )}
              </div>
              <Input
                type="number"
                disabled={!model.supportedFeatures.seed}
                value={advanced.seed !== null && advanced.seed !== undefined ? advanced.seed : ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? null : parseInt(e.target.value, 10);
                  setAdvanced((prev) => ({ ...prev, seed: val }));
                  setHasUnsavedChanges(true);
                }}
                placeholder={model.supportedFeatures.seed ? "VD: 42 (Để trống nếu chạy ngẫu nhiên)" : "Nhà cung cấp không hỗ trợ seed"}
                className="h-9 text-xs"
              />
            </div>

            {/* Stop Sequences */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                  Stop Sequences (Chuỗi dừng sinh câu)
                </Label>
                <span title="Mô hình sẽ dừng sinh văn bản ngay khi gặp các chuỗi ký tự này" className="text-slate-400 hover:text-slate-600 cursor-help">
                  <HelpCircle className="w-3 h-3" />
                </span>
              </div>

              {/* Tag Chips */}
              <div className="flex flex-wrap gap-1.5 min-h-[32px] p-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg">
                {advanced.stopSequences.length === 0 ? (
                  <span className="text-[11px] text-slate-400 italic">Chưa thiết lập chuỗi dừng nào</span>
                ) : (
                  advanced.stopSequences.map((seq) => (
                    <span
                      key={seq}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      <span>{seq}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveStopSeq(seq)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <Input
                  value={stopSeqInput}
                  onChange={(e) => setStopSeqInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddStopSeq();
                    }
                  }}
                  placeholder="Nhập chuỗi dừng (vd: User:, ###) rồi bấm Thêm..."
                  className="h-8 text-xs font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddStopSeq}
                  className="h-8 text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Thêm
                </Button>
              </div>
            </div>

            {/* System Instruction Override */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <Label className="text-xs font-bold text-[#07164F] dark:text-white block">
                  Cho phép ghi đè System Instruction
                </Label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Cho phép cấu hình prompt tùy chỉnh của quản trị viên thay thế prompt mặc định của nhà cung cấp.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={advanced.systemInstructionOverride}
                onClick={() => {
                  setAdvanced((prev) => ({
                    ...prev,
                    systemInstructionOverride: !prev.systemInstructionOverride,
                  }));
                  setHasUnsavedChanges(true);
                }}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                  advanced.systemInstructionOverride ? "bg-[#0866F5]" : "bg-slate-300 dark:bg-slate-700"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                    advanced.systemInstructionOverride ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>

            {/* Fallback Model */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-white">
                Mô hình dự phòng khi gặp sự cố (Fallback Model)
              </Label>
              <select
                value={advanced.fallbackModelId || ""}
                onChange={(e) => {
                  setAdvanced((prev) => ({
                    ...prev,
                    fallbackModelId: e.target.value || null,
                  }));
                  setHasUnsavedChanges(true);
                }}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="">-- Không sử dụng fallback --</option>
                {allModels
                  .filter((m) => m.id !== model.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.providerLabel})
                    </option>
                  ))}
              </select>
              <p className="text-[11px] text-slate-400">
                Tự động chuyển tiếp yêu cầu sang mô hình dự phòng nếu mô hình chính bị lỗi timeout hoặc vượt hạn mức rate limit.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

