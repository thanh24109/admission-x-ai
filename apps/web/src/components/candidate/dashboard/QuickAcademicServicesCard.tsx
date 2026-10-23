"use client";

import React from "react";
import Link from "next/link";
import {
  Star,
  BookOpen,
  GraduationCap,
  CreditCard,
  Award,
  Calendar,
  FileCheck,
  ArrowRight,
} from "lucide-react";
import { quickAcademicServicesMock, QuickServiceItem } from "@/data/academicDashboardMock";

interface QuickAcademicServicesCardProps {
  services?: QuickServiceItem[];
}

export function QuickAcademicServicesCard({
  services = quickAcademicServicesMock,
}: QuickAcademicServicesCardProps) {
  const getServiceIcon = (iconName: string) => {
    switch (iconName) {
      case "BookOpen":
        return BookOpen;
      case "GraduationCap":
        return GraduationCap;
      case "CreditCard":
        return CreditCard;
      case "Award":
        return Award;
      case "Calendar":
        return Calendar;
      case "FileCheck":
        return FileCheck;
      default:
        return BookOpen;
    }
  };

  const getColorStyles = (color: string) => {
    switch (color) {
      case "blue":
        return {
          icon: "text-blue-600 dark:text-blue-400",
          bg: "bg-blue-50/70 dark:bg-blue-950/30",
          border: "border-blue-100 dark:border-blue-900/30",
        };
      case "purple":
        return {
          icon: "text-purple-600 dark:text-purple-400",
          bg: "bg-purple-50/70 dark:bg-purple-950/30",
          border: "border-purple-100 dark:border-purple-900/30",
        };
      case "emerald":
        return {
          icon: "text-emerald-600 dark:text-emerald-400",
          bg: "bg-emerald-50/70 dark:bg-emerald-950/30",
          border: "border-emerald-100 dark:border-emerald-900/30",
        };
      case "amber":
        return {
          icon: "text-amber-600 dark:text-amber-400",
          bg: "bg-amber-50/70 dark:bg-amber-950/30",
          border: "border-amber-100 dark:border-amber-900/30",
        };
      case "rose":
        return {
          icon: "text-rose-600 dark:text-rose-400",
          bg: "bg-rose-50/70 dark:bg-rose-950/30",
          border: "border-rose-100 dark:border-rose-900/30",
        };
      case "indigo":
        return {
          icon: "text-indigo-600 dark:text-indigo-400",
          bg: "bg-indigo-50/70 dark:bg-indigo-950/30",
          border: "border-indigo-100 dark:border-indigo-900/30",
        };
      default:
        return {
          icon: "text-blue-600 dark:text-blue-400",
          bg: "bg-blue-50/70 dark:bg-blue-950/30",
          border: "border-blue-100 dark:border-blue-900/30",
        };
    }
  };

  return (
    <div className="flex flex-col justify-between h-full p-5 sm:p-6 bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-200/60 dark:border-amber-900/40">
              <Star className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm sm:text-base text-[#07164F] dark:text-white">
              Dịch vụ nhanh
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Hỏi đáp trực tiếp
          </span>
        </div>

        {/* 2-Column Grid of Service Tiles */}
        <div className="grid grid-cols-2 gap-2.5 mt-3.5">
          {services.map((srv) => {
            const IconComp = getServiceIcon(srv.icon);
            const colorStyle = getColorStyles(srv.color);

            return (
              <Link
                key={srv.id}
                href={`/candidate/chat?q=${encodeURIComponent(srv.query)}`}
                className={`flex flex-col items-start p-3 rounded-xl border ${colorStyle.border} ${colorStyle.bg} hover:border-[#0866F5]/50 dark:hover:border-[#3B82F6]/50 hover:bg-white dark:hover:bg-[#122A4E] shadow-2xs hover:shadow-xs transition-all group cursor-pointer`}
              >
                <div className="flex items-center justify-between w-full">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${colorStyle.icon} transition-transform group-hover:scale-110`}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>
                  <ArrowRight className="w-3 h-3 text-[#94A3B8] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
                <span className="mt-2 text-xs font-bold text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] leading-snug line-clamp-2 transition-colors">
                  {srv.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
