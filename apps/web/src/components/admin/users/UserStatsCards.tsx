"use client";

import React from "react";
import { Users, GraduationCap, UserCheck, ShieldCheck, ShieldAlert, TrendingUp } from "lucide-react";
import { UserStats } from "@/types/user";

interface UserStatsCardsProps {
  stats: UserStats;
}

export function UserStatsCards({ stats }: UserStatsCardsProps) {
  const cards = [
    {
      id: "total",
      title: "Tổng người dùng",
      value: stats.totalUsers.toLocaleString("vi-VN"),
      growth: stats.totalGrowth,
      subtext: "Sinh viên: 1.112 • Cán bộ: 86 • Quản trị: 50",
      icon: Users,
      iconBg: "bg-[#EEF4FF] text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "students",
      title: "Sinh viên",
      value: stats.students.toLocaleString("vi-VN"),
      growth: stats.studentsGrowth,
      subtext: "89,1% tổng người dùng",
      icon: GraduationCap,
      iconBg: "bg-[#EAF8F0] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "officers",
      title: "Cán bộ",
      value: stats.officers.toLocaleString("vi-VN"),
      growth: stats.officersGrowth,
      subtext: "6,9% tổng người dùng",
      icon: UserCheck,
      iconBg: "bg-[#E6F7F9] text-[#0284C7] dark:bg-cyan-950/50 dark:text-cyan-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "admins",
      title: "Quản trị viên",
      value: stats.admins.toLocaleString("vi-VN"),
      growth: stats.adminsGrowth,
      subtext: "4,0% tổng người dùng",
      icon: ShieldCheck,
      iconBg: "bg-[#F3EEFF] text-[#7C3AED] dark:bg-purple-950/50 dark:text-purple-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "locked",
      title: "Tài khoản bị khóa",
      value: stats.lockedUsers.toLocaleString("vi-VN"),
      growth: stats.lockedUsersGrowth,
      subtext: "0,6% tổng người dùng",
      icon: ShieldAlert,
      iconBg: "bg-[#FEECEC] text-[#EF4444] dark:bg-rose-950/50 dark:text-rose-400",
      badgeBg: "bg-[#FDF2F2] text-[#DC2626] dark:bg-rose-950/50 dark:text-rose-400",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            className="bg-white dark:bg-[#0B1930] border border-[#E2E8F0] dark:border-[#253B5B] rounded-2xl p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-all hover:shadow-md"
          >
            {/* Top row: Icon Container (w-11 h-11 rounded-2xl) + Title */}
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                <Icon className="w-5 h-5 stroke-[1.8]" />
              </div>
              <span className="text-sm font-medium text-[#475569] dark:text-[#94A3B8] truncate">
                {card.title}
              </span>
            </div>

            {/* Middle row: Big Value + Trend Badge side-by-side */}
            <div className="flex items-center gap-2.5 mt-3.5 mb-2">
              <span className="text-[28px] font-bold text-[#07164F] dark:text-white tracking-tight leading-none">
                {card.value}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${card.badgeBg}`}
              >
                <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                {card.growth}
              </span>
            </div>

            {/* Bottom row: Subtext directly below without divider */}
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate leading-normal">
              {card.subtext}
            </div>
          </div>
        );
      })}
    </div>
  );
}
