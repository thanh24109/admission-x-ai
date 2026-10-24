"use client";

import React, { useState, useEffect } from "react";
import { AdminUser, CreateUserInput, UserGender, UserRoleType, UserStatusType } from "@/types/user";
import { DEPARTMENTS } from "@/data/departments";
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
  onSubmit: (data: CreateUserInput, editId?: string) => Promise<void>;
}

export function UserFormDialog({
  open,
  onOpenChange,
  userToEdit,
  onSubmit,
}: UserFormDialogProps) {
  const isEdit = Boolean(userToEdit);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [role, setRole] = useState<UserRoleType>("student");
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<UserGender>("Nam");
  const [className, setClassName] = useState("");
  const [academicYear, setAcademicYear] = useState("2023 - 2027");
  const [status, setStatus] = useState<UserStatusType>("active");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (userToEdit) {
      setName(userToEdit.name);
      setEmail(userToEdit.email);
      setCode(userToEdit.code);
      setRole(userToEdit.role);
      setDepartment(userToEdit.department);
      setPhone(userToEdit.phone || "");
      setDob(userToEdit.dobIso || "");
      setGender(userToEdit.gender || "Nam");
      setClassName(userToEdit.className || "");
      setAcademicYear(userToEdit.academicYear || "2023 - 2027");
      setStatus(userToEdit.status);
    } else {
      setName("");
      setEmail("");
      setCode("");
      setRole("student");
      setDepartment(DEPARTMENTS[0]);
      setPhone("");
      setDob("");
      setGender("Nam");
      setClassName("");
      setAcademicYear("2023 - 2027");
      setStatus("active");
    }
    setErrors({});
  }, [userToEdit, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = "Họ và tên không được để trống";
    }

    if (!email.trim()) {
      newErrors.email = "Email không được để trống";
    } else if (!email.includes("@epu.edu.vn") && !email.includes("@")) {
      newErrors.email = "Email không đúng định dạng";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          email: email.trim(),
          code: code.trim(),
          role,
          department,
          phone: phone.trim() || undefined,
          dob: dob.trim() || undefined,
          gender,
          className: role === "student" ? className.trim() || undefined : undefined,
          academicYear: role === "student" ? academicYear.trim() || undefined : undefined,
          status,
        },
        userToEdit?.id
      );
      onOpenChange(false);
    } catch {
      // The page shows the API error; keep the form open so the input is not lost.
    } finally {
      setIsSubmitting(false);
    }
  };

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
              : "Nhập thông tin người dùng mới. Tài khoản sẽ được kích hoạt theo vai trò quy định."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
          {/* Row 1: Họ tên & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Họ và tên <span className="text-rose-500">*</span>
              </Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="VD: Nguyễn Văn An"
                className="h-9 text-xs"
              />
              {errors.name && (
                <p className="text-[11px] text-rose-500">{errors.name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Email cơ quan / trường <span className="text-rose-500">*</span>
              </Label>
              <Input
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: "" }));
                }}
                placeholder="VD: an.nguyen@epu.edu.vn"
                className="h-9 text-xs"
              />
              {errors.email && (
                <p className="text-[11px] text-rose-500">{errors.email}</p>
              )}
            </div>
          </div>

          {/* Row 2: Mã định danh & Số điện thoại */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Mã định danh (SV / CB / QTV)
              </Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: SV20230001, CB0001..."
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Số điện thoại
              </Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="VD: 0987 654 321"
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Row 3: Vai trò & Khoa/Phòng ban */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Vai trò <span className="text-rose-500">*</span>
              </Label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRoleType)}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="student">Sinh viên</option>
                <option value="officer">Cán bộ</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Đơn vị / Khoa / Phòng ban <span className="text-rose-500">*</span>
              </Label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                {DEPARTMENTS.map((dept) => (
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
                <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                  Lớp sinh hoạt
                </Label>
                <Input
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="VD: DCTT16A"
                  className="h-9 text-xs bg-white dark:bg-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                  Niên khóa
                </Label>
                <Input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="VD: 2023 - 2027"
                  className="h-9 text-xs bg-white dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          {/* Row 5: Giới tính & Trạng thái */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Giới tính
              </Label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "Nam" | "Nữ")}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Trạng thái tài khoản
              </Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatusType)}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="active">Đang hoạt động</option>
                <option value="suspended">Tạm khóa</option>
                <option value="locked">Đã khóa</option>
              </select>
            </div>
          </div>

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
              disabled={isSubmitting}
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
