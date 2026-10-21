import React from "react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import Link from "next/link";
import { Clock, ArrowLeft, MessageSquare } from "lucide-react";
import { initialAcademicConversations } from "@/data/chatMockData";

export default function CandidateConversationsPage() {
  return (
    <CandidateLayout variant="dashboard">
      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
        <Link href="/candidate" className="hover:text-[#0866F5] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về Chat AI học vụ</span>
        </Link>
        <span>/</span>
        <span className="text-[#07164F] dark:text-white font-medium">Lịch sử hội thoại</span>
      </div>

      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-6 sm:p-8 shadow-2xs">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#07164F] dark:text-white">Lịch sử hội thoại học vụ</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {initialAcademicConversations.length} phiên trao đổi đã lưu trong kỳ học 2026
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {initialAcademicConversations.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <MessageSquare className="w-4 h-4 text-[#0866F5] shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#07164F] dark:text-white truncate">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {item.updatedAt} • {item.messageCount} tin nhắn
                  </p>
                </div>
              </div>
              <Link
                href="/candidate"
                className="text-xs font-semibold text-[#0866F5] hover:underline shrink-0 ml-3"
              >
                Mở lại →
              </Link>
            </div>
          ))}
        </div>
      </div>
    </CandidateLayout>
  );
}
