"use client";

import React, { useState, useEffect } from "react";
import { KeyRound } from "lucide-react";
import { AdminUser, CreateUserInput, UserGender, UserRoleType } from "@/types/user";
import { ApiError } from "@/lib/apiClient";
import { ROLE_LABELS } from "@/lib/adminUsers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userToEdit?: AdminUser;
  departments: string[];
  /** Free school address for a name (annv@epu.edu.vn, annv2@…). */
  suggestEmail: (name: string) => Promise<string | null>;
  /** Rejects with ApiError on failure; the dialog then stays open and shows the error. */
  onSubmit: (data: CreateUserInput, editId?: string) => Promise<void>;
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SUGGEST_DELAY_MS = 300;
const PHONE_PATTERN = /^\+?[0-9 .()-]{6,20}$/;
/** API error codes that belong to one field. */
const FIELD_ERRORS: Record<string, string> = { email_taken: "email", code_taken: "code" };

const selectClass =
  "w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5] disabled:opacity-60 disabled:cursor-not-allowed";

function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function UserFormDialog({
  open,
  onOpenChange,
  userToEdit,
  departments,
  suggestEmail,
  onSubmit,
}: UserFormDialogProps) {
  const isEdit = Boolean(userToEdit);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  // The email follows the name until the administrator types one; clearing it resumes that.
  const [isEmailAuto, setIsEmailAuto] = useState(true);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [code, setCode] = useState("");
  const [role, setRole] = useState<UserRoleType>("student");
  const [department, setDepartment] = useState(departments[0] ?? "");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<UserGender | "">("");
  const [className, setClassName] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (userToEdit) {
      setName(userToEdit.name);
      setEmail(userToEdit.email);
      setCode(userToEdit.code);
      setRole(userToEdit.role);
      setDepartment(userToEdit.department);
      setPhone(userToEdit.phone || "");
      setDob(userToEdit.dobIso || "");
      setGender(userToEdit.gender || "");
      setClassName(userToEdit.className || "");
      setAcademicYear(userToEdit.academicYear || "");
    } else {
      setName("");
      setEmail("");
      setCode("");
      setRole("student");
      setDepartment(departments[0] ?? "");
      setPhone("");
      setDob("");
      setGender("");
      setClassName("");
      setAcademicYear("");
    }
    setIsEmailAuto(!userToEdit);
    setErrors({});
    setFormError(null);
    // `departments` only seeds the default unit of a new account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userToEdit, open]);

  useEffect(() => {
    if (!open || isEdit || !isEmailAuto) return;
    const fullName = name.trim();
    if (!fullName) {
      setEmail("");
      return;
    }
    let cancelled = false;
    setIsSuggesting(true);
    const timer = setTimeout(async () => {
      // Without a suggestion the administrator can still type the address.
      const suggestion = await suggestEmail(fullName).catch(() => null);
      if (cancelled) return;
      setEmail(suggestion ?? "");
      if (suggestion) setErrors((prev) => ({ ...prev, email: "" }));
      setIsSuggesting(false);
    }, SUGGEST_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setIsSuggesting(false);
    };
  }, [open, isEdit, isEmailAuto, name, suggestEmail]);

  const clearError = (field: string) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const validate = (): Record<string, string> => {
    const found: Record<string, string> = {};
    if (!name.trim()) found.name = "Họ và tên không được để trống";
    if (!email.trim()) {
      found.email = "Email không được để trống";
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      found.email = "Email không đúng định dạng";
    }
    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
      found.phone = "Số điện thoại chỉ gồm chữ số, khoảng trắng và các ký tự + . ( ) -";
    }
    if (dob && (dob > todayIso() || dob < "1900-01-01")) {
      found.dob = "Ngày sinh không hợp lệ";
    }
    return found;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onSubmit(
        {
          name: name.trim(),
          email: email.trim(),
          code: code.trim(),
          role,
          department,
          phone: phone.trim() || undefined,
          dob: dob || undefined,
          gender: gender || undefined,
          className: role === "student" ? className.trim() || undefined : undefined,
          academicYear: role === "student" ? academicYear.trim() || undefined : undefined,
        },
        userToEdit?.id
      );
      onOpenChange(false);
    } catch (error) {
      const field = error instanceof ApiError ? FIELD_ERRORS[error.code] : undefined;
      const message = error instanceof Error ? error.message : "Không lưu được thông tin.";
      if (field) {
        setErrors((prev) => ({ ...prev, [field]: message }));
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldError = (field: string) =>
    errors[field] ? (
      <p id={`user-form-${field}-error`} className="text-[11px] text-rose-500">
        {errors[field]}
      </p>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
            {isEdit ? "Chỉnh sửa thông tin người dùng" : "Thêm người dùng mới"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3]">
            {isEdit
              ? "Cập nhật các thông tin tài khoản người dùng trong hệ thống EPU."
              : "Nhập thông tin và chọn vai trò. Tài khoản được kích hoạt ngay sau khi tạo."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs" noValidate>
          {/* Row 1: Họ tên & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-form-name" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Họ và tên <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="user-form-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                placeholder="VD: Nguyễn Văn An"
                maxLength={200}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "user-form-name-error" : undefined}
                className="h-9 text-xs"
              />
              {fieldError("name")}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-form-email" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Email cơ quan / trường <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="user-form-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setIsEmailAuto(!isEdit && !e.target.value);
                  clearError("email");
                }}
                placeholder="VD: annv@epu.edu.vn"
                maxLength={320}
                autoComplete="off"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "user-form-email-error" : undefined}
                className="h-9 text-xs"
              />
              {fieldError("email")}
              {!isEdit && !errors.email && (
                <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">
                  {isSuggesting ? "Đang tạo email..." : "Tự động tạo theo họ tên, có thể sửa lại."}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Mã định danh & Số điện thoại */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-form-code" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Mã định danh (SV / CB / QTV)
              </Label>
              <Input
                id="user-form-code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  clearError("code");
                }}
                placeholder="VD: SV20230001, CB0001..."
                maxLength={50}
                aria-invalid={Boolean(errors.code)}
                aria-describedby={errors.code ? "user-form-code-error" : undefined}
                className="h-9 text-xs"
              />
              {fieldError("code")}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-form-phone" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Số điện thoại
              </Label>
              <Input
                id="user-form-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearError("phone");
                }}
                placeholder="VD: 0987 654 321"
                maxLength={20}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "user-form-phone-error" : undefined}
                className="h-9 text-xs"
              />
              {fieldError("phone")}
            </div>
          </div>

          {/* Row 3: Vai trò & Khoa/Phòng ban */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-form-role" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Vai trò <span className="text-rose-500">*</span>
              </Label>
              <select
                id="user-form-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRoleType)}
                disabled={isEdit}
                className={selectClass}
              >
                {(Object.keys(ROLE_LABELS) as UserRoleType[]).map((value) => (
                  <option key={value} value={value}>
                    {ROLE_LABELS[value]}
                  </option>
                ))}
              </select>
              {isEdit && (
                <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">
                  Đổi vai trò trong tab “Vai trò &amp; Phân quyền”.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-form-department" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Đơn vị / Khoa / Phòng ban
              </Label>
              <select
                id="user-form-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={selectClass}
              >
                <option value="">Chưa xác định</option>
                {/* Keep a unit that is no longer in the list selectable while editing. */}
                {department && !departments.includes(department) && (
                  <option value={department}>{department}</option>
                )}
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 4: Sinh viên specific fields (Lớp, Niên khóa) */}
          {role === "student" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-blue-50/50 dark:bg-blue-950/20 rounded-lg border border-blue-100 dark:border-blue-900/30">
              <div className="space-y-1.5">
                <Label htmlFor="user-form-class" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                  Lớp sinh hoạt
                </Label>
                <Input
                  id="user-form-class"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="VD: DCTT16A"
                  maxLength={50}
                  className="h-9 text-xs bg-white dark:bg-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-form-year" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                  Niên khóa
                </Label>
                <Input
                  id="user-form-year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="VD: 2023 - 2027"
                  maxLength={20}
                  className="h-9 text-xs bg-white dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          {/* Row 5: Ngày sinh & Giới tính */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-form-dob" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Ngày sinh
              </Label>
              <Input
                id="user-form-dob"
                type="date"
                value={dob}
                min="1900-01-01"
                max={todayIso()}
                onChange={(e) => {
                  setDob(e.target.value);
                  clearError("dob");
                }}
                aria-invalid={Boolean(errors.dob)}
                aria-describedby={errors.dob ? "user-form-dob-error" : undefined}
                className="h-9 text-xs"
              />
              {fieldError("dob")}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-form-gender" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Giới tính
              </Label>
              <select
                id="user-form-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as UserGender | "")}
                className={selectClass}
              >
                <option value="">Chưa xác định</option>
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>
          </div>

          {!isEdit && (
            <div className="flex gap-2.5 p-3 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <KeyRound className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                Hệ thống sẽ cấp <strong>mật khẩu tạm</strong> cho tài khoản này và hiển thị sau khi tạo
                để bạn bàn giao. Người dùng đăng nhập bằng email và mật khẩu tạm, sau đó đổi mật khẩu.
              </p>
            </div>
          )}

          {formError && (
            <p role="alert" className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-md px-3 py-2">
              {formError}
            </p>
          )}

          <DialogFooter className="pt-3 border-t border-slate-100 dark:border-slate-800 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-9 px-4 text-xs"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isSuggesting}
              className="h-9 px-5 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white"
            >
              {isSubmitting
                ? "Đang lưu..."
                : isEdit
                ? "Lưu thay đổi"
                : "Tạo người dùng"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
