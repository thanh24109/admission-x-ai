"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  IdCard,
  Layers,
  Loader2,
  Lock,
  Mail,
  Pencil,
  Phone,
  RotateCw,
  Save,
  User,
  Users,
  VenusAndMars,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/authContext";
import {
  PROFILE_GENDERS,
  profileInitials,
  validateProfile,
  type EditableProfileField,
  type ProfileErrors,
  type StudentProfile,
} from "@/lib/studentProfile";
import { createProfileService } from "@/services/profileService";

const inputClass =
  "bg-[#F4F8FD] dark:bg-[#12223C] border-[#E3ECF8] dark:border-[#1E3250] text-[#0B1D49] dark:text-white";
const selectClass =
  "w-full h-9 rounded-md border border-[#E3ECF8] dark:border-[#1E3250] bg-[#F4F8FD] dark:bg-[#12223C] px-3 text-sm text-[#0B1D49] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0866D9]/40";

interface ProfileFieldRowProps {
  id: string;
  label: string;
  icon: React.ElementType;
  /** Shown when not editing (or always, for read-only fields). */
  value: string;
  editing?: boolean;
  error?: string;
  mono?: boolean;
  /** The control used while editing; fields without one stay read-only. */
  children?: React.ReactNode;
}

function ProfileFieldRow({
  id,
  label,
  icon: Icon,
  value,
  editing = false,
  error,
  mono = false,
  children,
}: ProfileFieldRowProps) {
  const showControl = editing && children;
  const LabelTag = showControl ? "label" : "span";
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[168px_1fr] items-start sm:items-center gap-1.5 sm:gap-3 min-h-9">
      <LabelTag
        {...(showControl ? { htmlFor: id } : {})}
        className="flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap"
      >
        <Icon className="h-3.5 w-3.5 text-[#0866D9] shrink-0" />
        <span>{label}</span>
      </LabelTag>
      <div className="min-w-0">
        {showControl ? (
          children
        ) : (
          <p
            className={cn(
              "text-sm font-medium break-words",
              value ? "text-[#0B1D49] dark:text-white" : "text-slate-400 dark:text-slate-500 italic font-normal",
              mono && value && "font-mono tabular-nums"
            )}
          >
            {value || "Chưa cập nhật"}
          </p>
        )}
        {showControl && error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
      </div>
    </div>
  );
}

function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
      <h2 className="text-sm font-semibold text-[#0B1D49] dark:text-slate-100">{children}</h2>
      {aside}
    </div>
  );
}

const cardClass =
  "bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-6 sm:p-8 shadow-2xs";

export function StudentProfileForm() {
  const { authFetch } = useAuth();
  const service = useMemo(() => createProfileService(authFetch), [authFetch]);

  const [saved, setSaved] = useState<StudentProfile | null>(null);
  const [draft, setDraft] = useState<StudentProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setSaved(await service.getProfile());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Không tải được hồ sơ.");
    }
  }, [service]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!saved) {
    return (
      <div className={cardClass}>
        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
            <AlertCircle className="h-6 w-6 text-rose-500" />
            <p className="text-sm text-slate-600 dark:text-slate-300">{loadError}</p>
            <Button type="button" variant="outline" onClick={() => void load()} className="rounded-xl">
              <RotateCw className="h-4 w-4 mr-1.5" />
              Thử lại
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải hồ sơ…
          </div>
        )}
      </div>
    );
  }

  const shown = editing && draft ? draft : saved;

  const updateField = (key: EditableProfileField, value: string) => {
    setDraft((prev) => (prev ? ({ ...prev, [key]: value } as StudentProfile) : prev));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const startEditing = () => {
    setDraft(saved);
    setErrors({});
    setSaveError(null);
    setSavedNotice(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setDraft(null);
    setErrors({});
    setSaveError(null);
    setEditing(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || saving) return;
    const nextErrors = validateProfile(draft);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await service.updateProfile(saved, draft);
      setSaved(updated);
      setDraft(null);
      setEditing(false);
      setSavedNotice(updated === saved ? "Không có thay đổi nào cần lưu." : "Đã lưu thông tin hồ sơ.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Không lưu được hồ sơ. Bạn thử lại nhé.");
    } finally {
      setSaving(false);
    }
  };

  const textInput = (
    key: EditableProfileField,
    id: string,
    props: React.ComponentProps<typeof Input> = {}
  ) => (
    <Input
      id={id}
      value={draft?.[key] ?? ""}
      onChange={(e) => updateField(key, e.target.value)}
      aria-invalid={Boolean(errors[key])}
      disabled={saving}
      {...props}
      className={cn(inputClass, errors[key] && "border-rose-500", props.className)}
    />
  );

  const summary = [
    saved.className,
    saved.cohortYear && `Khóa ${saved.cohortYear}`,
    saved.educationLevel && `${saved.educationLevel}${saved.trainingType ? ` (${saved.trainingType})` : ""}`,
  ].filter(Boolean);

  return (
    <div className={cardClass}>
      {/* Top Identity Summary */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-slate-100 dark:border-slate-800/80">
        <div
          aria-hidden
          className="flex w-20 h-20 shrink-0 items-center justify-center rounded-full bg-[#0866D9] text-2xl font-bold text-white ring-4 ring-[#0866D9]/20"
        >
          {profileInitials(saved.fullName) || <User className="h-8 w-8" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-[#0B1D49] dark:text-white">{saved.fullName}</h1>
            <span className="inline-flex items-center rounded-full bg-[#0866D9]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#0866D9] dark:text-sky-300">
              Sinh viên
            </span>
          </div>
          {summary.length > 0 && (
            <p className="text-sm text-[#0866D9] dark:text-sky-400 font-medium mt-0.5">{summary.join(" • ")}</p>
          )}
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 font-mono tabular-nums">
            MSV: {saved.studentCode || "—"} · Khoa: {saved.faculty || "—"}
          </p>
        </div>
        {!editing && (
          <Button
            type="button"
            onClick={startEditing}
            className="rounded-xl bg-[#0866D9] hover:bg-[#0756B5] text-white shrink-0"
          >
            <Pencil className="h-4 w-4 mr-1.5" />
            Chỉnh sửa
          </Button>
        )}
      </div>

      {/* Saved Feedback */}
      {savedNotice && !editing && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
        {/* Locked Identity Section */}
        <div>
          <SectionTitle
            aside={
              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                <Lock className="h-3 w-3" />
                Không cho phép chỉnh sửa trực tiếp
              </span>
            }
          >
            Thông tin định danh cố định
          </SectionTitle>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-3.5">
            <ProfileFieldRow id="student-fullname" label="Họ và tên" icon={User} value={saved.fullName} />
            <ProfileFieldRow
              id="student-code"
              label="Mã sinh viên (MSV)"
              icon={IdCard}
              value={saved.studentCode}
              mono
            />
          </div>
          <p className="mt-2.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Họ và tên cùng Mã sinh viên được đồng bộ từ hồ sơ đào tạo. Liên hệ Phòng Đào tạo nếu cần điều chỉnh.
          </p>
        </div>

        {/* Academic & Personal Info */}
        <div className="pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <SectionTitle>Thông tin đào tạo &amp; cá nhân</SectionTitle>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-3.5">
            <ProfileFieldRow
              id="student-class"
              label="Lớp học"
              icon={Users}
              value={shown.className}
              editing={editing}
              error={errors.className}
            >
              {textInput("className", "student-class", { placeholder: "VD: D17CNPM1", autoFocus: true })}
            </ProfileFieldRow>

            <ProfileFieldRow
              id="student-cohort"
              label="Khóa học (năm vào trường)"
              icon={Calendar}
              value={shown.cohortYear}
              editing={editing}
              error={errors.cohortYear}
              mono
            >
              {textInput("cohortYear", "student-cohort", {
                placeholder: "VD: 2022 hoặc 2022-2027",
                className: "tabular-nums",
              })}
            </ProfileFieldRow>

            <ProfileFieldRow
              id="student-birthdate"
              label="Ngày sinh"
              icon={Calendar}
              value={shown.birthDate}
              editing={editing}
              error={errors.birthDate}
              mono
            >
              {textInput("birthDate", "student-birthdate", {
                placeholder: "dd/mm/yyyy",
                inputMode: "numeric",
                className: "tabular-nums",
              })}
            </ProfileFieldRow>

            <ProfileFieldRow
              id="student-gender"
              label="Giới tính"
              icon={VenusAndMars}
              value={shown.gender}
              editing={editing}
            >
              <select
                id="student-gender"
                value={draft?.gender ?? ""}
                onChange={(e) => updateField("gender", e.target.value)}
                disabled={saving}
                className={selectClass}
              >
                <option value="">Chưa cập nhật</option>
                {PROFILE_GENDERS.map((gender) => (
                  <option key={gender} value={gender}>
                    {gender}
                  </option>
                ))}
              </select>
            </ProfileFieldRow>

            <ProfileFieldRow id="student-level" label="Bậc đào tạo" icon={GraduationCap} value={shown.educationLevel} />
            <ProfileFieldRow
              id="student-training-type"
              label="Loại hình đào tạo"
              icon={Layers}
              value={shown.trainingType}
            />

            <ProfileFieldRow
              id="student-faculty"
              label="Khoa"
              icon={Building2}
              value={shown.faculty}
              editing={editing}
              error={errors.faculty}
            >
              {textInput("faculty", "student-faculty", { placeholder: "VD: Khoa Công nghệ thông tin" })}
            </ProfileFieldRow>
          </div>
        </div>

        {/* Contact Info */}
        <div className="pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <SectionTitle>Thông tin liên hệ</SectionTitle>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-3.5">
            <ProfileFieldRow
              id="student-phone"
              label="Số điện thoại"
              icon={Phone}
              value={shown.phone}
              editing={editing}
              error={errors.phone}
              mono
            >
              {textInput("phone", "student-phone", {
                type: "tel",
                inputMode: "tel",
                autoComplete: "tel",
                placeholder: "VD: 0987 654 321",
                className: "tabular-nums",
              })}
            </ProfileFieldRow>

            <ProfileFieldRow
              id="student-email"
              label="Email cá nhân"
              icon={Mail}
              value={shown.personalEmail}
              editing={editing}
              error={errors.personalEmail}
            >
              {textInput("personalEmail", "student-email", {
                type: "email",
                inputMode: "email",
                autoComplete: "email",
                placeholder: "VD: ten@gmail.com",
              })}
            </ProfileFieldRow>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] sm:pl-[180px]">
              Dùng tài khoản Google của email này để đăng nhập nhanh. Hãy kiểm tra kỹ để không nhập
              nhầm email của người khác.
            </p>
          </div>
        </div>

        {/* Actions (edit mode only) */}
        {editing && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Bậc đào tạo và loại hình đào tạo do nhà trường quy định nên không chỉnh sửa được.
            </p>
            {saveError && (
              <p role="alert" className="flex items-center gap-2 text-sm text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {saveError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={cancelEditing}
                disabled={saving}
                className="rounded-xl border-[#E3ECF8] dark:border-[#1E3250]"
              >
                <X className="h-4 w-4 mr-1.5" />
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#0866D9] hover:bg-[#0756B5] text-white"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-1.5" />
                )}
                {saving ? "Đang lưu…" : "Lưu thông tin"}
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
