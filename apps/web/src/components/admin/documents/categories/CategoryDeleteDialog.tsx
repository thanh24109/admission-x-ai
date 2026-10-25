"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, AlertTriangle, ArrowRightLeft } from "lucide-react";
import { DocumentCategory } from "@/types/documentCategory";

interface CategoryDeleteDialogProps {
  isOpen: boolean;
  category: DocumentCategory | null;
  onClose: () => void;
  /**
   * Deletes the category; with documents, `moveTo` is the category that receives them (the API
   * moves and deletes in one transaction). Rejects on failure: the dialog shows the error.
   */
  onConfirmDelete: (categoryId: string, moveTo?: string) => Promise<void>;
  /** All categories, for choosing where the documents go. */
  loadMoveTargets: () => Promise<DocumentCategory[]>;
}

export function CategoryDeleteDialog({
  isOpen,
  category,
  onClose,
  onConfirmDelete,
  loadMoveTargets,
}: CategoryDeleteDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [targets, setTargets] = useState<DocumentCategory[] | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, isSubmitting]);

  const hasDocuments = Boolean(category && category.documentCount > 0);

  // Load the possible destinations only when documents have to be moved.
  useEffect(() => {
    setError(null);
    setMoveTo("");
    setTargets(null);
    if (!isOpen || !category || !hasDocuments) return;
    let current = true;
    loadMoveTargets()
      .then((all) => {
        if (current) setTargets(all.filter((c) => c.id !== category.id));
      })
      .catch((err) => {
        if (current) {
          setTargets([]);
          setError(err instanceof Error ? err.message : "Không tải được danh sách danh mục.");
        }
      });
    return () => {
      current = false;
    };
  }, [isOpen, category, hasDocuments, loadMoveTargets]);

  if (!isOpen || !category || !mounted) return null;

  const handleConfirm = async () => {
    if (hasDocuments && !moveTo) {
      setError("Hãy chọn danh mục sẽ nhận các tài liệu.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirmDelete(category.id, hasDocuments ? moveTo : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xóa được danh mục.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const target = targets?.find((t) => t.id === moveTo);
  const noTargets = hasDocuments && targets !== null && targets.length === 0;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0 }}
      className="fixed inset-0 z-50 m-0 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Đóng"
          className="absolute top-4 right-4 p-1 rounded-lg text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                hasDocuments
                  ? "bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
                  : "bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400"
              }`}
            >
              {hasDocuments ? (
                <ArrowRightLeft className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3
                id="delete-dialog-title"
                className="text-base font-bold text-[#07164F] dark:text-white"
              >
                {hasDocuments ? "Chuyển tài liệu rồi xóa danh mục" : "Xóa danh mục tài liệu?"}
              </h3>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Mã slug: <code className="font-mono">{category.slug}</code>
              </span>
            </div>
          </div>

          {hasDocuments ? (
            <>
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/30 text-xs text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
                <p>
                  Danh mục <span className="font-bold">&ldquo;{category.name}&rdquo;</span> đang
                  chứa <span className="font-bold">{category.documentCount} tài liệu</span>. Danh
                  mục chỉ được xóa sau khi các tài liệu này được chuyển sang danh mục khác.
                </p>
              </div>

              {noTargets ? (
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  Chưa có danh mục nào khác để nhận tài liệu. Hãy tạo danh mục mới trước, sau đó
                  quay lại xóa danh mục này.
                </p>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor="category-move-to"
                    className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]"
                  >
                    Chuyển tài liệu sang danh mục
                  </label>
                  <select
                    id="category-move-to"
                    value={moveTo}
                    onChange={(e) => {
                      setMoveTo(e.target.value);
                      setError(null);
                    }}
                    disabled={targets === null || isSubmitting}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#CBD5E1] dark:border-[#1E3250] text-[#07164F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] disabled:opacity-60"
                  >
                    <option value="">
                      {targets === null ? "Đang tải danh mục..." : "Chọn danh mục đích"}
                    </option>
                    {targets?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.documentCount} tài liệu)
                      </option>
                    ))}
                  </select>
                  {target && (
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {category.documentCount} tài liệu sẽ thuộc &ldquo;{target.name}&rdquo;, sau
                      đó &ldquo;{category.name}&rdquo; bị xóa. Hai bước diễn ra cùng lúc.
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Bạn có chắc chắn muốn xóa danh mục{" "}
              <span className="font-bold text-[#07164F] dark:text-white">
                &ldquo;{category.name}&rdquo;
              </span>
              ? Danh mục không chứa tài liệu nào. Thao tác này không thể hoàn tác.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="text-[11px] text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#07164F] dark:text-[#94A3B8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer disabled:opacity-50"
            >
              {noTargets ? "Đóng" : "Hủy"}
            </button>
            {!noTargets && (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSubmitting || (hasDocuments && !moveTo)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#EF4444] hover:bg-[#DC2626] active:bg-[#B91C1C] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting
                  ? "Đang xử lý..."
                  : hasDocuments
                  ? "Chuyển tài liệu và xóa"
                  : "Xác nhận xóa"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
