"use client";

import React, { useState } from "react";
import { GraduationCap, Search, Plus, BookOpen, Layers, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ProgramItem {
  id: string;
  code: string;
  name: string;
  department: string;
  credits: number;
  duration: string;
  degree: string;
  status: "active" | "updating";
}

const INITIAL_PROGRAMS: ProgramItem[] = [
  {
    id: "p-1",
    code: "7480201",
    name: "Công nghệ thông tin",
    department: "Khoa Công nghệ thông tin",
    credits: 150,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-2",
    code: "7480101",
    name: "Khoa học máy tính",
    department: "Khoa Công nghệ thông tin",
    credits: 150,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-3",
    code: "7520201",
    name: "Kỹ thuật điện",
    department: "Khoa Kỹ thuật điện",
    credits: 155,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-4",
    code: "7520207",
    name: "Kỹ thuật điều khiển & Tự động hóa",
    department: "Khoa Điều khiển & Tự động hóa",
    credits: 155,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-5",
    code: "7520216",
    name: "Kỹ thuật năng lượng",
    department: "Khoa Năng lượng",
    credits: 150,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-6",
    code: "7520130",
    name: "Kỹ thuật nhiệt",
    department: "Khoa Công nghệ năng lượng",
    credits: 150,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-7",
    code: "7510301",
    name: "Công nghệ kỹ thuật điện, điện tử",
    department: "Khoa Điện tử - Viễn thông",
    credits: 150,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-8",
    code: "7510205",
    name: "Công nghệ kỹ thuật cơ điện tử",
    department: "Khoa Cơ khí",
    credits: 150,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "active",
  },
  {
    id: "p-9",
    code: "7340101",
    name: "Quản trị kinh doanh",
    department: "Khoa Quản trị kinh doanh",
    credits: 130,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-10",
    code: "7340201",
    name: "Tài chính - Ngân hàng",
    department: "Khoa Tài chính - Kế toán",
    credits: 130,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-11",
    code: "7340301",
    name: "Kế toán",
    department: "Khoa Tài chính - Kế toán",
    credits: 130,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-12",
    code: "7340115",
    name: "Marketing",
    department: "Khoa Quản trị kinh doanh",
    credits: 130,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-13",
    code: "7510605",
    name: "Logistics và Quản lý chuỗi cung ứng",
    department: "Khoa Quản lý công nghiệp & Năng lượng",
    credits: 135,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-14",
    code: "7340404",
    name: "Quản lý năng lượng",
    department: "Khoa Quản lý công nghiệp & Năng lượng",
    credits: 135,
    duration: "4 năm",
    degree: "Cử nhân",
    status: "active",
  },
  {
    id: "p-15",
    code: "7480108",
    name: "Công nghệ thông tin (Định hướng AI)",
    department: "Khoa Công nghệ thông tin",
    credits: 150,
    duration: "4,5 năm",
    degree: "Kỹ sư",
    status: "updating",
  },
];

export default function StaffProgramsPage() {
  const [search, setSearch] = useState("");

  const filtered = INITIAL_PROGRAMS.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.code.includes(search) ||
      p.department.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            Chương trình đào tạo (15 CTĐT đang triển khai)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Quản lý khung chương trình, số tín chỉ và học phần chuẩn Trường Đại học Điện lực (EPU).
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#0D1C36] p-3 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã ngành, tên chương trình, khoa..."
            className="pl-9 h-8 text-xs rounded-xl"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Hiển thị <strong>{filtered.length}</strong> / 15 chương trình
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#0D1C36] shadow-xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-600 dark:text-slate-300 font-semibold">
              <th className="py-3 px-4 w-12 text-center">#</th>
              <th className="py-3 px-4 min-w-[220px]">Tên chương trình đào tạo</th>
              <th className="py-3 px-4 min-w-[120px] font-mono">Mã ngành</th>
              <th className="py-3 px-4 min-w-[200px]">Đơn vị quản lý</th>
              <th className="py-3 px-4 text-center min-w-[90px]">Số tín chỉ</th>
              <th className="py-3 px-4 text-center min-w-[90px]">Thời gian</th>
              <th className="py-3 px-4 text-center min-w-[110px]">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {filtered.map((item, idx) => (
              <tr
                key={item.id}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="py-3 px-4 text-center text-slate-400 font-mono">
                  {idx + 1}
                </td>
                <td className="py-3 px-4">
                  <div className="font-bold text-slate-900 dark:text-white leading-tight">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Trình độ {item.degree}
                  </div>
                </td>
                <td className="py-3 px-4 font-mono font-medium text-slate-600 dark:text-slate-300">
                  {item.code}
                </td>
                <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                  {item.department}
                </td>
                <td className="py-3 px-4 text-center font-bold text-slate-800 dark:text-slate-200">
                  {item.credits}
                </td>
                <td className="py-3 px-4 text-center text-slate-500">
                  {item.duration}
                </td>
                <td className="py-3 px-4 text-center">
                  {item.status === "active" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Đang áp dụng</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      <span>Đang cập nhật</span>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
