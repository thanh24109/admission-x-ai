"use client";

import React from "react";
import { Users, GraduationCap, UserCheck, ShieldCheck, ShieldAlert, TrendingUp } from "lucide-react";
import { UserStats } from "@/types/user";
import { formatShare } from "@/lib/adminUsers";

interface UserStatsCardsProps {
  stats: UserStats | null;
  isLoading?: boolean;
}

export function UserStatsCards({ stats, isLoading = false }: UserStatsCardsProps) {
  const format = (n: number) => n.toLocaleString("vi-VN");
  const total = stats?.totalUsers ?? 0;
  const period = stats?.periodDays ?? 30;

  const cards = [
    {
      id: "total",
      title: "Tổng người dùng",
      value: stats ? format(stats.totalUsers) : "—",
      growth: stats?.totalGrowth ?? null,
      growthTitle: `Tăng trưởng trong ${period} ngày qua`,
      subtext: stats
        ? `Sinh viên: ${format(stats.students)} • Cán bộ: ${format(stats.officers)} • Quản trị: ${format(stats.admins)}`
        : "",
      icon: Users,
      iconBg: "bg-[#EEF4FF] text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "students",
      title: "Sinh viên",
      value: stats ? format(stats.students) : "—",
      growth: stats?.studentsGrowth ?? null,
      growthTitle: `Tăng trưởng trong ${period} ngày qua`,
      subtext: stats ? `${formatShare(stats.students, total)} tổng người dùng` : "",
      icon: GraduationCap,
      iconBg: "bg-[#EAF8F0] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "officers",
      title: "Cán bộ",
      value: stats ? format(stats.officers) : "—",
      growth: stats?.officersGrowth ?? null,
      growthTitle: `Tăng trưởng trong ${period} ngày qua`,
      subtext: stats ? `${formatShare(stats.officers, total)} tổng người dùng` : "",
      icon: UserCheck,
      iconBg: "bg-[#E6F7F9] text-[#0284C7] dark:bg-cyan-950/50 dark:text-cyan-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "admins",
      title: "Quản trị viên",
      value: stats ? format(stats.admins) : "—",
      growth: stats?.adminsGrowth ?? null,
      growthTitle: `Tăng trưởng trong ${period} ngày qua`,
      subtext: stats ? `${formatShare(stats.admins, total)} tổng người dùng` : "",
      icon: ShieldCheck,
      iconBg: "bg-[#F3EEFF] text-[#7C3AED] dark:bg-purple-950/50 dark:text-purple-400",
      badgeBg: "bg-[#E8F8EE] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400",
    },
    {
      id: "locked",
      title: "Tài khoản bị khóa",
      value: stats ? format(stats.lockedUsers) : "—",
      growth: stats && stats.lockedInPeriod > 0 ? `+${format(stats.lockedInPeriod)}` : null,
      growthTitle: `Số lần khóa tài khoản trong ${period} ngày qua`,
      subtext: stats ? `${formatShare(stats.lockedUsers, total)} tổng người dùng` : "",
      icon: ShieldAlert,
      iconBg: "bg-[#FEECEC] text-[#EF4444] dark:bg-rose-950/50 dark:text-rose-400",
      badgeBg: "bg-[#FDF2F2] text-[#DC2626] dark:bg-rose-950/50 dark:text-rose-400",
    },
  ];

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
      aria-busy={isLoading}
    >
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
              {isLoading && !stats ? (
                <span className="h-7 w-16 rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ) : (
                <span className="text-[28px] font-bold text-[#07164F] dark:text-white tracking-tight leading-none">
                  {card.value}
                </span>
              )}
              {card.growth && (
                <span
                  title={card.growthTitle}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${card.badgeBg}`}
                >
                  <TrendingUp className="w-3.5 h-3.5 stroke-[2.5]" />
                  {card.growth}
                </span>
              )}
            </div>

            {/* Bottom row: Subtext directly below without divider */}
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate leading-normal min-h-[18px]">
              {card.subtext}
            </div>
          </div>
        );
      })}
    </div>
  );
}
