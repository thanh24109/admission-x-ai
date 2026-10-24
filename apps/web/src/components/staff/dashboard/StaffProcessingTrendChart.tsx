"use client";

import React from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { PROCESSING_TREND_DATA } from "@/data/staffMockData";

export function StaffProcessingTrendChart() {
  return (
    <div className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between h-[360px]">
      {/* Chart Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Lượt xử lý tài liệu theo thời gian
          </h2>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0866D9]" />
            <span>Đã tải lên</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
            <span>Đã OCR</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
            <span>Chờ duyệt</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6]" />
            <span>Đã công bố</span>
          </div>
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div className="flex-1 w-full h-full min-h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={PROCESSING_TREND_DATA}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorUploaded" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0866D9" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#0866D9" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorOcr" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorPublished" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorPending" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="currentColor"
              className="text-slate-100 dark:text-slate-800/60"
            />

            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#94A3B8", fontSize: 11 }}
              dy={8}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#94A3B8", fontSize: 11 }}
              domain={[0, 100]}
              ticks={[0, 20, 40, 60, 80, 100]}
            />

            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-xl shadow-lg text-xs space-y-1">
                      <div className="font-bold text-slate-800 dark:text-white mb-1">
                        Ngày {label}
                      </div>
                      {payload.map((entry, index) => (
                        <div
                          key={`item-${index}`}
                          className="flex items-center justify-between gap-4"
                        >
                          <span
                            className="flex items-center gap-1.5"
                            style={{ color: entry.color }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: entry.color }}
                            />
                            <span>{entry.name}:</span>
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {entry.value} tài liệu
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }
                return null;
              }}
            />

            <Area
              type="monotone"
              dataKey="uploaded"
              name="Đã tải lên"
              stroke="#0866D9"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorUploaded)"
            />
            <Area
              type="monotone"
              dataKey="ocr"
              name="Đã OCR"
              stroke="#10B981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorOcr)"
            />
            <Area
              type="monotone"
              dataKey="published"
              name="Đã công bố"
              stroke="#8B5CF6"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorPublished)"
            />
            <Area
              type="monotone"
              dataKey="pending"
              name="Chờ duyệt"
              stroke="#F59E0B"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorPending)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
