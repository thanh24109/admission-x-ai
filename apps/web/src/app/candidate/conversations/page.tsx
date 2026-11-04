import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { ConversationHistoryList } from "@/components/chat/ConversationHistoryList";

export default function CandidateConversationsPage() {
  return (
    <CandidateLayout variant="dashboard">
      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
        <Link href="/candidate/chat" className="hover:text-[#0866F5] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về Chat AI học vụ</span>
        </Link>
        <span>/</span>
        <span className="text-[#07164F] dark:text-white font-medium">Lịch sử hội thoại</span>
      </div>
      <ConversationHistoryList chatPath="/candidate/chat" />
    </CandidateLayout>
  );
}
