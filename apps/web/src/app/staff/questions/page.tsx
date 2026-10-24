"use client";

import React, { useState } from "react";
import {
  MessageSquare,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  Send,
  User,
} from "lucide-react";
import { STUDENT_QUESTIONS, StaffStudentQuestion } from "@/data/staffMockData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function StaffQuestionsPage() {
  const [questions, setQuestions] = useState<StaffStudentQuestion[]>(STUDENT_QUESTIONS);
  const [selectedQuestion, setSelectedQuestion] = useState<StaffStudentQuestion | null>(
    STUDENT_QUESTIONS[0] || null
  );
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSendReply = () => {
    if (!replyText.trim() || !selectedQuestion) return;
    setIsSending(true);

    setTimeout(() => {
      setIsSending(false);
      setSuccessMsg(`Đã gửi câu trả lời tới sinh viên ${selectedQuestion.studentName}`);
      setReplyText("");
      setTimeout(() => setSuccessMsg(null), 3500);
    }, 600);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          Hỗ trợ & Giải đáp thắc mắc sinh viên
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Tiếp nhận và phản hồi các câu hỏi học vụ, quy chế đào tạo và thủ tục sinh viên được phân công.
        </p>
      </div>

      {successMsg && (
        <div className="p-3 text-xs rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main 2-column interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Questions List (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Hộp thư câu hỏi ({questions.length})
            </span>
            <span className="text-[11px] text-slate-400">Ưu tiên xử lý</span>
          </div>

          <div className="space-y-2">
            {questions.map((q) => {
              const isSelected = selectedQuestion?.id === q.id;
              return (
                <div
                  key={q.id}
                  onClick={() => setSelectedQuestion(q)}
                  className={cn(
                    "p-3 rounded-xl border transition-all cursor-pointer text-left",
                    isSelected
                      ? "bg-blue-50/70 border-blue-200 dark:bg-blue-950/40 dark:border-blue-900 shadow-2xs"
                      : "bg-white dark:bg-[#0E1E38] border-slate-100 dark:border-slate-800/70 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  )}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          "w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-[10px]",
                          q.avatarColor
                        )}
                      >
                        {q.studentInitials}
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {q.studentName}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {q.timeAgo}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {q.question}
                  </p>

                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span
                      className={cn(
                        "font-semibold",
                        q.priorityType === "rose"
                          ? "text-rose-600 dark:text-rose-400"
                          : q.priorityType === "amber"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      )}
                    >
                      {q.priorityLabel}
                    </span>
                    <span className="text-slate-400 text-[10px]">Chờ cán bộ trả lời</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Question Details & Response Composer (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs space-y-4">
          {selectedQuestion ? (
            <>
              {/* Question Header */}
              <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-xs",
                      selectedQuestion.avatarColor
                    )}
                  >
                    {selectedQuestion.studentInitials}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {selectedQuestion.studentName}
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Sinh viên Đại học Điện lực (EPU) · Gửi {selectedQuestion.timeAgo}
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/60">
                  {selectedQuestion.priorityLabel}
                </span>
              </div>

              {/* Question Message */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                <span className="font-semibold block mb-1 text-slate-500 text-[11px]">
                  Nội dung câu hỏi của sinh viên:
                </span>
                {selectedQuestion.question}
              </div>

              {/* Response Editor */}
              <div className="space-y-2 pt-2">
                <label className="text-xs font-bold text-slate-900 dark:text-white block">
                  Soạn câu trả lời học vụ chính thức:
                </label>
                <textarea
                  rows={5}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Nhập nội dung giải đáp căn cứ theo quy chế đào tạo, học phần hoặc hướng dẫn thủ tục..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-primary leading-relaxed"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-400">
                  Phản hồi sẽ được gửi trực tiếp tới tài khoản sinh viên.
                </span>
                <Button
                  onClick={handleSendReply}
                  disabled={isSending || !replyText.trim()}
                  className="h-9 px-4 text-xs font-semibold bg-[#0866D9] hover:bg-[#0756B5] text-white gap-1.5 rounded-xl shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSending ? "Đang gửi..." : "Gửi phản hồi"}</span>
                </Button>
              </div>
            </>
          ) : (
            <div className="py-20 text-center text-slate-400 text-xs">
              Chọn một câu hỏi bên trái để xem chi tiết và phản hồi.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
