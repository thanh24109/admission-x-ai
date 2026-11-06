"use client";

import React, { useState } from "react";
import { Play, Sparkles, Bot, BookOpen, CheckCircle, Loader2, RefreshCw } from "lucide-react";
import { AIPrompt, PromptTestMock } from "@/types/aiConfig";
import { aiConfigService } from "@/services/aiConfigService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface PromptTestPanelProps {
  currentPrompt: AIPrompt;
  allPrompts: AIPrompt[];
}

export function PromptTestPanel({ currentPrompt, allPrompts }: PromptTestPanelProps) {
  const [selectedPromptId, setSelectedPromptId] = useState(currentPrompt.id);
  const [question, setQuestion] = useState("Sinh viên cần điều kiện gì để xét tốt nghiệp?");
  const [testResult, setTestResult] = useState<PromptTestMock | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const sampleQuestions = [
    "Sinh viên cần điều kiện gì để xét tốt nghiệp?",
    "Học bổng khuyến khích học tập kỳ 1 tính như thế nào?",
    "Học phí ngành Công nghệ thông tin là bao nhiêu một tín chỉ?",
  ];

  const handleRunTest = async () => {
    if (!question.trim()) return;
    try {
      setIsRunning(true);
      const res = await aiConfigService.testPrompt(selectedPromptId, question);
      setTestResult(res);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E3ECF8] dark:border-[#1E3048] pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#07164F] dark:text-white uppercase tracking-wider">
              Thử nghiệm Prompt bằng Mock
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Mô phỏng câu trả lời của Trợ lý AI EPU khi áp dụng cấu hình prompt này
            </p>
          </div>
        </div>

        {/* Mock Badge */}
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 self-start sm:self-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>Mock Response – Không gọi LLM</span>
        </span>
      </div>

      {/* Query Formulation Form */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Select prompt */}
          <div className="w-full sm:w-64 shrink-0 space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
              Prompt áp dụng:
            </span>
            <select
              value={selectedPromptId}
              onChange={(e) => setSelectedPromptId(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
            >
              {allPrompts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.typeLabel})
                </option>
              ))}
            </select>
          </div>

          {/* Question input */}
          <div className="flex-1 space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block">
              Câu hỏi kiểm thử:
            </span>
            <div className="flex gap-2">
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleRunTest();
                  }
                }}
                placeholder="Nhập câu hỏi của sinh viên..."
                className="h-9 text-xs"
              />
              <Button
                type="button"
                onClick={handleRunTest}
                disabled={isRunning || !question.trim()}
                className="h-9 px-4 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-xs shrink-0 gap-1.5"
              >
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>Chạy thử</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Quick Sample Questions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] text-slate-400 font-medium">Gợi ý câu hỏi:</span>
          {sampleQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuestion(q);
              }}
              className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-slate-600 dark:text-slate-300 hover:text-[#0866F5] transition-colors"
            >
              &quot;{q}&quot;
            </button>
          ))}
        </div>
      </div>

      {/* Result Display Area */}
      {testResult && (
        <div className="mt-4 p-4 rounded-xl bg-slate-50/70 dark:bg-[#071326]/60 border border-slate-200 dark:border-slate-800 space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#07164F] dark:text-white">
                Kết quả mô phỏng trả về
              </span>
              {testResult.score && (
                <span className="text-[10px] px-2 py-0.2 rounded-full font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                  Độ khớp RAG: {Math.round(testResult.score * 100)}%
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleRunTest}
              className="text-[11px] text-[#0866F5] hover:underline flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Chạy lại</span>
            </button>
          </div>

          <div className="text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed font-sans bg-white dark:bg-[#0B1930] p-4 rounded-lg border border-slate-200/80 dark:border-slate-800/80">
            {testResult.mockResponse}
          </div>

          {testResult.citation && (
            <div className="p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 text-[11px] text-blue-900 dark:text-blue-300 flex items-start gap-2">
              <BookOpen className="w-3.5 h-3.5 text-[#0866F5] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">📚 Căn cứ trích dẫn: </span>
                <span>{testResult.citation}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

