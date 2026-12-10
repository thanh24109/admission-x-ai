"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  IdCard,
  Layers,
  Lock,
  RotateCcw,
  Save,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface StudentAccountProfile {
  fullName: string;
  studentCode: string;
  avatarUrl: string;
  className: string;
  educationLevel: string;
  trainingType: string;
  faculty: string;
  major: string;
  cohortYear: string;
  birthDate: string;
}

const DEFAULT_STUDENT_PROFILE: StudentAccountProfile = {
  fullName: "Nguyễn Văn An",
  studentCode: "22810310128",
  avatarUrl: "/asset/candidate-avatar.jpg",
  className: "D17CNPM1",
  educationLevel: "Đại học",
  trainingType: "Chính quy",
  faculty: "CNTT",
  major: "CNTT",
  cohortYear: "2022",
  birthDate: "15/08/2004",
};

const EDUCATION_LEVELS = ["Đại học", "Liên thông đại học", "Sau đại học"];
const TRAINING_TYPES = ["Chính quy", "Vừa làm vừa học", "Đào tạo từ xa"];
const COHORT_YEARS = ["2020", "2021", "2022", "2023", "2024", "2025", "2026"];
const BIRTH_DATE_REGEX = /^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;

interface ProfileFieldRowProps {
  htmlFor: string;
  label: string;
  icon: React.ElementType;
  error?: string;
  children: React.ReactNode;
}

function ProfileFieldRow({ htmlFor, label, icon: Icon, error, children }: ProfileFieldRowProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[168px_1fr] items-start sm:items-center gap-1.5 sm:gap-3">
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap"
      >
        <Icon className="h-3.5 w-3.5 text-[#0866D9] shrink-0" />
        <span>{label}</span>
      </label>
      <div className="min-w-0">
        {children}
        {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
      </div>
    </div>
  );
}

export function StudentProfileForm() {
  const [form, setForm] = useState<StudentAccountProfile>(DEFAULT_STUDENT_PROFILE);
  const [errors, setErrors] = useState<Partial<Record<keyof StudentAccountProfile, string>>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const updateField = <K extends keyof StudentAccountProfile>(
    key: K,
    value: StudentAccountProfile[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (savedNotice) setSavedNotice(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof StudentAccountProfile, string>> = {};

    if (!form.className.trim()) nextErrors.className = "Vui lòng nhập lớp học (VD: D17CNPM1).";
    if (!form.faculty.trim()) nextErrors.faculty = "Vui lòng nhập khoa (VD: CNTT, ĐTVT).";
    if (!form.major.trim()) nextErrors.major = "Vui lòng nhập chuyên ngành.";
    if (!BIRTH_DATE_REGEX.test(form.birthDate.trim())) {
      nextErrors.birthDate = "Ngày sinh phải đúng định dạng dd/mm/yyyy.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSavedNotice("Đã lưu thông tin hồ sơ sinh viên.");
  };

  const handleReset = () => {
    setForm(DEFAULT_STUDENT_PROFILE);
    setErrors({});
    setSavedNotice(null);
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-6 sm:p-8 shadow-2xs">
      {/* Top Identity Summary */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-slate-100 dark:border-slate-800/80">
        <div className="relative w-20 h-20 rounded-full overflow-hidden ring-4 ring-[#0866D9]/20 shrink-0">
          <Image
            src={form.avatarUrl}
            alt={form.fullName}
            fill
            sizes="80px"
            className="object-cover"
          />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-[#0B1D49] dark:text-white">{form.fullName}</h1>
            <span className="inline-flex items-center rounded-full bg-[#0866D9]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#0866D9] dark:text-sky-300">
              Sinh viên
            </span>
          </div>
          <p className="text-sm text-[#0866D9] dark:text-sky-400 font-medium mt-0.5">
            {form.className || "Chưa cập nhật lớp"} • Khóa {form.cohortYear} • {form.educationLevel} ({form.trainingType})
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 font-mono tabular-nums">
            MSV: {form.studentCode} · Khoa: {form.faculty || "—"}
          </p>
        </div>
      </div>

      {/* Saved Feedback */}
      {savedNotice && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Profile Form */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {/* Locked Identity Section */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="text-sm font-semibold text-[#0B1D49] dark:text-slate-100">
              Thông tin định danh cố định
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              <Lock className="h-3 w-3" />
              Không cho phép chỉnh sửa trực tiếp
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-3.5">
            <ProfileFieldRow htmlFor="student-fullname" label="Họ và tên" icon={User}>
              <div className="relative">
                <Input
                  id="student-fullname"
                  value={form.fullName}
                  disabled
                  aria-describedby="identity-lock-hint"
                  className="pr-9 bg-slate-100/90 dark:bg-[#0D1B34]/70 border-slate-200 dark:border-[#1E3250] text-slate-600 dark:text-slate-300 disabled:opacity-80 cursor-not-allowed"
                />
                <Lock className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </ProfileFieldRow>

            <ProfileFieldRow htmlFor="student-code" label="Mã sinh viên (MSV)" icon={IdCard}>
              <div className="relative">
                <Input
                  id="student-code"
                  value={form.studentCode}
                  disabled
                  aria-describedby="identity-lock-hint"
                  className="pr-9 bg-slate-100/90 dark:bg-[#0D1B34]/70 border-slate-200 dark:border-[#1E3250] text-slate-600 dark:text-slate-300 font-mono tabular-nums disabled:opacity-80 cursor-not-allowed"
                />
                <Lock className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </ProfileFieldRow>
          </div>
          <p id="identity-lock-hint" className="mt-2.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Họ và tên cùng Mã sinh viên được đồng bộ từ hồ sơ đào tạo. Liên hệ Phòng Đào tạo nếu cần điều chỉnh.
          </p>
        </div>

        {/* Editable Academic & Personal Info */}
        <div className="pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <h2 className="text-sm font-semibold text-[#0B1D49] dark:text-slate-100 mb-3.5">
            Thông tin đào tạo &amp; cá nhân
          </h2>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-3.5">
            <ProfileFieldRow
              htmlFor="student-class"
              label="Lớp học"
              icon={Users}
              error={errors.className}
            >
              <Input
                id="student-class"
                value={form.className}
                onChange={(e) => updateField("className", e.target.value)}
                placeholder="VD: D17CNPM1"
                className={cn(
                  "bg-[#F4F8FD] dark:bg-[#12223C] border-[#E3ECF8] dark:border-[#1E3250] text-[#0B1D49] dark:text-white",
                  errors.className && "border-rose-500"
                )}
              />
            </ProfileFieldRow>

            <ProfileFieldRow
              htmlFor="student-birthdate"
              label="Ngày sinh (dd/mm/yyyy)"
              icon={Calendar}
              error={errors.birthDate}
            >
              <Input
                id="student-birthdate"
                value={form.birthDate}
                onChange={(e) => updateField("birthDate", e.target.value)}
                placeholder="dd/mm/yyyy"
                className={cn(
                  "bg-[#F4F8FD] dark:bg-[#12223C] border-[#E3ECF8] dark:border-[#1E3250] text-[#0B1D49] dark:text-white tabular-nums",
                  errors.birthDate && "border-rose-500"
                )}
              />
            </ProfileFieldRow>

            <ProfileFieldRow htmlFor="student-level" label="Bậc đào tạo" icon={GraduationCap}>
              <select
                id="student-level"
                value={form.educationLevel}
                onChange={(e) => updateField("educationLevel", e.target.value)}
                className="w-full h-9 rounded-md border border-[#E3ECF8] dark:border-[#1E3250] bg-[#F4F8FD] dark:bg-[#12223C] px-3 text-sm text-[#0B1D49] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0866D9]/40"
              >
                {EDUCATION_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </ProfileFieldRow>

            <ProfileFieldRow htmlFor="student-training-type" label="Loại hình đào tạo" icon={Layers}>
              <select
                id="student-training-type"
                value={form.trainingType}
                onChange={(e) => updateField("trainingType", e.target.value)}
                className="w-full h-9 rounded-md border border-[#E3ECF8] dark:border-[#1E3250] bg-[#F4F8FD] dark:bg-[#12223C] px-3 text-sm text-[#0B1D49] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0866D9]/40"
              >
                {TRAINING_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </ProfileFieldRow>

            <ProfileFieldRow
              htmlFor="student-faculty"
              label="Khoa"
              icon={Building2}
              error={errors.faculty}
            >
              <Input
                id="student-faculty"
                value={form.faculty}
                onChange={(e) => updateField("faculty", e.target.value)}
                placeholder="VD: CNTT, ĐTVT, Điện..."
                className={cn(
                  "bg-[#F4F8FD] dark:bg-[#12223C] border-[#E3ECF8] dark:border-[#1E3250] text-[#0B1D49] dark:text-white",
                  errors.faculty && "border-rose-500"
                )}
              />
            </ProfileFieldRow>

            <ProfileFieldRow
              htmlFor="student-major"
              label="Chuyên ngành"
              icon={BookOpen}
              error={errors.major}
            >
              <Input
                id="student-major"
                value={form.major}
                onChange={(e) => updateField("major", e.target.value)}
                placeholder="VD: CNTT, ĐTVT, Công nghệ phần mềm..."
                className={cn(
                  "bg-[#F4F8FD] dark:bg-[#12223C] border-[#E3ECF8] dark:border-[#1E3250] text-[#0B1D49] dark:text-white",
                  errors.major && "border-rose-500"
                )}
              />
            </ProfileFieldRow>

            <ProfileFieldRow htmlFor="student-cohort" label="Khóa học (năm vào trường)" icon={Calendar}>
              <select
                id="student-cohort"
                value={form.cohortYear}
                onChange={(e) => updateField("cohortYear", e.target.value)}
                className="w-full h-9 rounded-md border border-[#E3ECF8] dark:border-[#1E3250] bg-[#F4F8FD] dark:bg-[#12223C] px-3 text-sm text-[#0B1D49] dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0866D9]/40"
              >
                {COHORT_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </ProfileFieldRow>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800/80">
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="rounded-xl border-[#E3ECF8] dark:border-[#1E3250]"
          >
            <RotateCcw className="h-4 w-4 mr-1.5" />
            Khôi phục mặc định
          </Button>
          <Button
            type="submit"
            className="rounded-xl bg-[#0866D9] hover:bg-[#0756B5] text-white"
          >
            <Save className="h-4 w-4 mr-1.5" />
            Lưu thông tin
          </Button>
        </div>
      </form>
    </div>
  );
}
