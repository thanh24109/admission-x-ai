"use client";

import React from "react";
import Link from "next/link";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { ArrowRight } from "lucide-react";
import { CATEGORY_DONUT_DATA } from "@/data/staffMockData";

export function StaffCategoryDonutChart() {
  const totalCount = CATEGORY_DONUT_DATA.reduce((acc, cur) => acc + cur.count, 0);

  return (
    <div className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between h-[360px]">
      {/* Header with Title & Action */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Phân loại tài liệu theo loại
        </h2>
        <Link
          href="/staff/documents"
          className="text-xs font-semibold text-[#0866D9] dark:text-blue-400 hover:underline inline-flex items-center gap-1 group"
        >
          <span>Xem chi tiết</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Body: Donut Chart on left + Percentage Legend on right */}
      <div className="flex-1 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Donut Chart with Center Text */}
        <div className="relative w-[180px] h-[180px] shrink-0 mx-auto sm:mx-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-lg shadow-lg text-xs">
                        <span className="font-semibold text-slate-800 dark:text-white">
                          {data.name}:
                        </span>{" "}
                        <span className="text-[#0866D9] font-bold">
                          {data.count} ({data.percentage})
                        </span>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Pie
                data={CATEGORY_DONUT_DATA}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={3}
                stroke="none"
              >
                {CATEGORY_DONUT_DATA.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          {/* Center Text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-none">
              {totalCount}
            </span>
            <span className="text-[11px] text-slate-400 font-medium mt-1">
              tài liệu
            </span>
          </div>
        </div>

        {/* Legend List */}
        <div className="flex-1 w-full space-y-2 text-xs">
          {CATEGORY_DONUT_DATA.map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.name}</span>
              </div>
              <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                {item.percentage}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
