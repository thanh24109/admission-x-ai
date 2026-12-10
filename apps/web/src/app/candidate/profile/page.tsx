import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { StudentProfileForm } from "@/components/candidate/profile/StudentProfileForm";

export default function CandidateProfilePage() {
  return (
    <CandidateLayout>
      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-3">
        <Link href="/candidate" className="hover:text-[#0866D9] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về Tổng quan</span>
        </Link>
        <span>/</span>
        <span className="text-[#0B1D49] dark:text-white font-medium">Hồ sơ cá nhân</span>
      </div>

      <StudentProfileForm />
    </CandidateLayout>
  );
}
