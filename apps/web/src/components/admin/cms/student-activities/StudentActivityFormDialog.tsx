"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import {
  ADMIN_ACTIVITY_IMAGE_PRESETS,
  ADMIN_ACTIVITY_TOPICS,
  formatIsoToDisplayDate,
  slugifyVietnamese,
  type AdminActivityStatus,
  type AdminActivityTopic,
  type AdminStudentActivity,
} from "@/data/adminStudentActivitiesMock";
import { cn } from "@/lib/utils";

export interface StudentActivityFormValues {
  title: string;
  slug: string;
  topic: AdminActivityTopic;
  status: AdminActivityStatus;
  featured: boolean;
  author: string;
  source: string;
  publishedDate: string;
  image: string;
  excerpt: string;
  contentText: string;
  /** Set only for articles written in the rich text editor (Tạo nhanh). */
  contentHtml?: string;
}

interface StudentActivityFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: AdminStudentActivity | null;
  onSubmit: (values: StudentActivityFormValues) => void;
}

const DEFAULT_FORM: StudentActivityFormValues = {
  title: "",
  slug: "",
  topic: "Hoạt động sinh viên",
  status: "draft",
  featured: false,
  author: "Quản trị viên",
  source: "Phòng Công tác sinh viên",
  publishedDate: new Date().toISOString().slice(0, 10),
  image: ADMIN_ACTIVITY_IMAGE_PRESETS[0].src,
  excerpt: "",
  contentText: "",
};

export function StudentActivityFormDialog({
  open,
  onOpenChange,
  editingItem,
  onSubmit,
}: StudentActivityFormDialogProps) {
  const [form, setForm] = useState<StudentActivityFormValues>(DEFAULT_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof StudentActivityFormValues, string>>>({});

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setForm({
        title: editingItem.title,
        slug: editingItem.slug,
        topic: editingItem.topic,
        status: editingItem.status,
        featured: editingItem.featured,
        author: editingItem.author,
        source: editingItem.source,
        publishedDate: editingItem.publishedDate,
        image: editingItem.image,
        excerpt: editingItem.excerpt,
        contentText: editingItem.content.join("\n\n"),
        contentHtml: editingItem.contentHtml,
      });
      setSlugTouched(true);
    } else {
      setForm({
        ...DEFAULT_FORM,
        publishedDate: new Date().toISOString().slice(0, 10),
      });
      setSlugTouched(false);
    }
    setErrors({});
  }, [open, editingItem]);

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: slugTouched ? prev.slug : slugifyVietnamese(value),
    }));
    if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof StudentActivityFormValues, string>> = {};
    if (!form.title.trim()) nextErrors.title = "Vui lòng nhập tiêu đề bài viết.";
    if (!form.slug.trim()) nextErrors.slug = "Vui lòng nhập đường dẫn (slug).";
    if (!form.excerpt.trim()) nextErrors.excerpt = "Vui lòng nhập tóm tắt ngắn.";
    if (!form.contentText.trim()) nextErrors.contentText = "Vui lòng nhập nội dung bài viết.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      ...form,
      title: form.title.trim(),
      slug: slugifyVietnamese(form.slug) || slugifyVietnamese(form.title),
      excerpt: form.excerpt.trim(),
      author: form.author.trim() || "Ban Quản trị EPU",
      source: form.source.trim() || "Trường Đại học Điện lực",
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0B1A33] border-slate-200 dark:border-slate-800">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
            {editingItem ? "Chỉnh sửa bài viết Hoạt động sinh viên" : "Tạo bài viết Hoạt động sinh viên mới"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Biên tập nội dung hiển thị cho chuyên mục Hoạt động sinh viên.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label htmlFor="activity-title" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Tiêu đề bài viết <span className="text-rose-500">*</span>
              </label>
              <Input
                id="activity-title"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="VD: Sinh viên EPU chung tay tiết kiệm năng lượng..."
                className="bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700"
              />
              {errors.title && <p className="text-xs text-rose-500">{errors.title}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="activity-slug" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Đường dẫn (Slug) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="activity-slug"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm((prev) => ({ ...prev, slug: e.target.value }));
                  if (errors.slug) setErrors((prev) => ({ ...prev, slug: undefined }));
                }}
                placeholder="sinh-vien-epu-tiet-kiem-nang-luong"
                className="bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 font-mono text-xs"
              />
              {errors.slug && <p className="text-xs text-rose-500">{errors.slug}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="activity-topic" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Chủ đề hoạt động
              </label>
              <select
                id="activity-topic"
                value={form.topic}
                onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value as AdminActivityTopic }))}
                className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40"
              >
                {ADMIN_ACTIVITY_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="activity-status" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Trạng thái xuất bản
              </label>
              <select
                id="activity-status"
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value as AdminActivityStatus }))}
                className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40"
              >
                <option value="published">Đã xuất bản</option>
                <option value="pending">Chờ duyệt</option>
                <option value="draft">Bản nháp</option>
                <option value="archived">Lưu trữ</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="activity-date" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ngày đăng ({formatIsoToDisplayDate(form.publishedDate)})
              </label>
              <Input
                id="activity-date"
                type="date"
                value={form.publishedDate}
                onChange={(e) => setForm((prev) => ({ ...prev, publishedDate: e.target.value }))}
                className="bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="activity-author" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Người biên tập
              </label>
              <Input
                id="activity-author"
                value={form.author}
                onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                className="bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="activity-source" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Đơn vị / Nguồn tin
              </label>
              <Input
                id="activity-source"
                value={form.source}
                onChange={(e) => setForm((prev) => ({ ...prev, source: e.target.value }))}
                className="bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          {/* Thumbnail picker + preview */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="activity-image-preset" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ảnh đại diện bài viết
              </label>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, featured: !prev.featured }))}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-colors",
                  form.featured
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                )}
              >
                <Star className={cn("h-3.5 w-3.5", form.featured && "fill-current")} />
                {form.featured ? "Đang ghim nổi bật" : "Ghim bài nổi bật"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 items-center">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                <Image
                  src={form.image}
                  alt="Xem trước ảnh đại diện"
                  fill
                  sizes="140px"
                  className="object-cover"
                />
              </div>
              <div className="space-y-2">
                <select
                  id="activity-image-preset"
                  value={form.image}
                  onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                  className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-800 dark:text-slate-100"
                >
                  {ADMIN_ACTIVITY_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.src} value={preset.src}>
                      {preset.label} ({preset.src})
                    </option>
                  ))}
                </select>
                <Input
                  value={form.image}
                  onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                  placeholder="/news/spotlight_3563.jpg"
                  className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="activity-excerpt" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Mô tả ngắn (Sapo) <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="activity-excerpt"
              rows={2}
              value={form.excerpt}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, excerpt: e.target.value }));
                if (errors.excerpt) setErrors((prev) => ({ ...prev, excerpt: undefined }));
              }}
              placeholder="Tóm tắt nội dung chính hiển thị trên thẻ bài viết..."
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40"
            />
            {errors.excerpt && <p className="text-xs text-rose-500">{errors.excerpt}</p>}
          </div>

          <div className="space-y-1.5">
            <label
              id="activity-content-label"
              htmlFor="activity-content"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Nội dung chi tiết{editingItem?.contentHtml ? "" : " (mỗi đoạn cách nhau 1 dòng trống)"}{" "}
              <span className="text-rose-500">*</span>
            </label>
            {editingItem?.contentHtml ? (
              <RichTextEditor
                key={editingItem.id}
                labelledBy="activity-content-label"
                initialHtml={editingItem.contentHtml}
                invalid={Boolean(errors.contentText)}
                onChange={({ html, text }) => {
                  setForm((prev) => ({ ...prev, contentHtml: html, contentText: text }));
                  if (errors.contentText) setErrors((prev) => ({ ...prev, contentText: undefined }));
                }}
              />
            ) : (
              <textarea
                id="activity-content"
                rows={6}
                value={form.contentText}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, contentText: e.target.value }));
                  if (errors.contentText) setErrors((prev) => ({ ...prev, contentText: undefined }));
                }}
                placeholder="Nhập các đoạn nội dung của bài viết..."
                className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40"
              />
            )}
            {errors.contentText && <p className="text-xs text-rose-500">{errors.contentText}</p>}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" className="bg-[#0866F5] hover:bg-[#0757D6] text-white">
              {editingItem ? "Lưu thay đổi" : "Tạo bài viết"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
