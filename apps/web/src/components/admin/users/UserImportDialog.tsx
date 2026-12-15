"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import type { AdminUserService } from "@/services/adminUserService";
import type { StudentImportPreview, StudentImportResult } from "@/types/user";
import { importFileProblem, sortImportRows } from "@/lib/adminUsers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface UserImportDialogProps {
  service: AdminUserService;
  onClose: () => void;
  /** Called once accounts have been created, so the list can be reloaded. */
  onImported: () => void;
}

function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Excel list → row-by-row check → accounts. Mounted only while open, so it always starts empty. */
export function UserImportDialog({ service, onClose, onImported }: UserImportDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<StudentImportPreview | null>(null);
  const [result, setResult] = useState<StudentImportResult | null>(null);
  const [busy, setBusy] = useState<"template" | "check" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const run = async (step: NonNullable<typeof busy>, action: () => Promise<void>) => {
    setBusy(step);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Đã có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setBusy(null);
    }
  };

  const chooseFile = (chosen: File | undefined) => {
    if (!chosen || busy) return;
    const problem = importFileProblem(chosen);
    if (problem) {
      setError(problem);
      return;
    }
    run("check", async () => {
      setPreview(await service.previewImport(chosen));
      setFile(chosen);
    });
  };

  const createAccounts = () =>
    run("import", async () => {
      if (!file) return;
      const created = await service.importStudents(file);
      setResult(created);
      onImported();
    });

  const shown = result ?? preview;

  return (
    // An import in progress cannot be dismissed: its result holds the sign-in details.
    <Dialog open onOpenChange={(open) => !open && busy !== "import" && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
            {result ? `Đã tạo ${result.valid} tài khoản` : "Nhập sinh viên từ Excel"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3]">
            {result
              ? "Tải danh sách tài khoản để bàn giao cho sinh viên. Sinh viên phải đổi mật khẩu ở lần đăng nhập đầu tiên."
              : preview
              ? "Kiểm tra danh sách trước khi tạo. Chưa có tài khoản nào được tạo."
              : "Mỗi dòng trong file là một tài khoản sinh viên, tối đa 1.000 sinh viên mỗi file."}
          </DialogDescription>
        </DialogHeader>

        {!shown && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326]">
              <p className="text-xs text-[#07164F] dark:text-slate-200">
                Bắt buộc có <strong>Họ và tên</strong> và <strong>Mã sinh viên</strong>. Email để
                trống sẽ được tạo tự động.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onClick={() =>
                  run("template", async () =>
                    saveFile(await service.downloadImportTemplate(), "mau-danh-sach-sinh-vien.xlsx")
                  )
                }
                className="h-8 px-3 text-xs gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Tải file mẫu
              </Button>
            </div>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                chooseFile(e.dataTransfer.files[0]);
              }}
              className={`w-full flex flex-col items-center gap-2 px-4 py-10 rounded-xl border-2 border-dashed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] ${
                isDragging
                  ? "border-[#0866F5] bg-blue-50 dark:bg-blue-950/30"
                  : "border-[#C9D9F0] dark:border-[#253B5B] hover:border-[#0866F5]"
              }`}
            >
              {busy === "check" ? (
                <Loader2 className="w-7 h-7 text-[#0866F5] animate-spin" />
              ) : (
                <FileSpreadsheet className="w-7 h-7 text-[#0866F5]" />
              )}
              <span className="text-sm font-semibold text-[#07164F] dark:text-white">
                {busy === "check" ? "Đang kiểm tra danh sách..." : "Chọn file hoặc kéo thả vào đây"}
              </span>
              <span className="text-xs text-[#667DAA] dark:text-[#9CB1D3]">
                File .xlsx, tối đa 5 MB
              </span>
            </button>
          </div>
        )}

        {shown && (
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              {file && (
                <span className="font-medium text-[#07164F] dark:text-white break-all">{file.name}</span>
              )}
              <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {shown.valid} {result ? "đã tạo" : "hợp lệ"}
              </span>
              {shown.invalid > 0 && (
                <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {shown.invalid} dòng lỗi, {result ? "đã bỏ qua" : "sẽ bị bỏ qua"}
                </span>
              )}
              {result && (
                <span className="text-[#07164F] dark:text-white">
                  Mật khẩu tạm: <strong className="font-mono">{result.temporaryPassword}</strong>
                </span>
              )}
            </div>

            <div className="max-h-[45vh] overflow-auto rounded-lg border border-[#E3ECF8] dark:border-[#253B5B]">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-[#F8FAFC] dark:bg-[#071326] text-[#667DAA] dark:text-[#9CB1D3]">
                  <tr>
                    {["Dòng", "Họ và tên", "Mã sinh viên", "Email", "Lớp", "Kết quả"].map((title) => (
                      <th key={title} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                        {title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3ECF8] dark:divide-[#253B5B] text-[#07164F] dark:text-slate-200">
                  {sortImportRows(shown.rows).map((row) => (
                    <tr key={row.row} className={row.errors.length ? "bg-rose-50/70 dark:bg-rose-950/20" : ""}>
                      <td className="px-3 py-2 text-[#667DAA] dark:text-[#9CB1D3]">{row.row}</td>
                      <td className="px-3 py-2 font-medium">{row.name || "—"}</td>
                      <td className="px-3 py-2">{row.code || "—"}</td>
                      <td className="px-3 py-2">
                        {row.email || "—"}
                        {row.emailGenerated && (
                          <span className="ml-1.5 text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">(tự tạo)</span>
                        )}
                      </td>
                      <td className="px-3 py-2">{row.className || "—"}</td>
                      <td className="px-3 py-2">
                        {row.errors.length ? (
                          <span className="text-rose-600 dark:text-rose-400">{row.errors.join("; ")}</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {result ? "Đã tạo" : "Hợp lệ"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          aria-label="Chọn file Excel danh sách sinh viên"
          className="hidden"
          onChange={(e) => {
            chooseFile(e.target.files?.[0]);
            e.target.value = ""; // the same file can be chosen again after a fix
          }}
        />

        <DialogFooter className="pt-3 border-t border-slate-100 dark:border-slate-800 gap-2">
          {preview && !result && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy !== null}
              onClick={() => inputRef.current?.click()}
              className="h-9 px-4 text-xs gap-1.5"
            >
              {busy === "check" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              Chọn file khác
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy === "import"}
            onClick={onClose}
            className="h-9 px-4 text-xs"
          >
            {result ? "Đóng" : "Hủy"}
          </Button>
          {preview && !result && (
            <Button
              type="button"
              disabled={busy !== null || preview.valid === 0}
              onClick={createAccounts}
              className="h-9 px-5 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white gap-1.5"
            >
              {busy === "import" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {busy === "import" ? "Đang tạo..." : `Tạo ${preview.valid} tài khoản`}
            </Button>
          )}
          {result && (
            <Button
              type="button"
              onClick={() => saveFile(result.accountsFile, "tai-khoan-sinh-vien.xlsx")}
              className="h-9 px-5 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Tải danh sách tài khoản
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
