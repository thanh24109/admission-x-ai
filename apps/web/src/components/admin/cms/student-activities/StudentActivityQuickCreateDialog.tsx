"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles, Undo2 } from "lucide-react";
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
import { RichTextEditor, type RichTextValue } from "@/components/editor/RichTextEditor";
import { useAuth } from "@/lib/authContext";
import { ApiError } from "@/lib/apiClient";
import { defaultSourceForRole, summarySourceProblem } from "@/lib/studentActivities";
import { summarizeArticle } from "@/services/articleService";

export interface QuickCreateValues {
  title: string;
  excerpt: string;
  contentHtml: string;
  contentText: string;
  source: string;
  author: string;
}

interface QuickCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: QuickCreateValues) => void;
}

const FIELD_CLASS = "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700";
const LABEL_CLASS = "text-xs font-semibold text-slate-700 dark:text-slate-200";
const EMPTY_CONTENT: RichTextValue = { html: "", text: "", isEmpty: true };

export function StudentActivityQuickCreateDialog({ open, onOpenChange, onSubmit }: QuickCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // A click beside the dialog must not throw away a pasted article.
        onInteractOutside={(e) => e.preventDefault()}
        className="max-w-3xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0B1A33] border-slate-200 dark:border-slate-800"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Tạo nhanh bài viết</DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Bài được lưu ở trạng thái Bản nháp. Chủ đề, ảnh đại diện và đường dẫn có thể chỉnh sau.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted with the dialog, so every opening starts from an empty form. */}
        <QuickCreateForm
          onCancel={() => onOpenChange(false)}
          onSubmit={(values) => {
            onSubmit(values);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function QuickCreateForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (values: QuickCreateValues) => void;
}) {
  const { user, authFetch } = useAuth();
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState<RichTextValue>(EMPTY_CONTENT);
  const [source, setSource] = useState(() => defaultSourceForRole(user?.role));
  const [errors, setErrors] = useState<{ title?: string; excerpt?: string; content?: string }>({});

  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  /** The text an AI summary replaced, so it can be brought back. */
  const [replaced, setReplaced] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const generateSummary = async () => {
    const problem = summarySourceProblem(content.text);
    setAiError(problem);
    if (problem) return;
    const controller = new AbortController();
    request.current = controller;
    setGenerating(true);
    try {
      const summary = await summarizeArticle(authFetch, { title, content: content.text }, controller.signal);
      if (controller.signal.aborted) return;
      setReplaced(excerpt.trim() ? excerpt : null);
      setExcerpt(summary);
      setErrors((prev) => ({ ...prev, excerpt: undefined }));
    } catch (error) {
      if (controller.signal.aborted) return;
      setAiError(error instanceof ApiError ? error.message : "Không tạo được tóm tắt. Vui lòng thử lại.");
    } finally {
      if (!controller.signal.aborted) setGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!title.trim()) next.title = "Vui lòng nhập tiêu đề bài viết.";
    if (!excerpt.trim()) next.excerpt = "Vui lòng nhập tóm tắt hoặc bấm “Tạo tóm tắt bằng AI”.";
    if (content.isEmpty || !content.text.trim()) next.content = "Vui lòng nhập nội dung bài viết.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit({
      title: title.trim(),
      excerpt: excerpt.trim(),
      contentHtml: content.html,
      contentText: content.text,
      source: source.trim() || defaultSourceForRole(user?.role),
      author: user?.name ?? "",
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="quick-title" className={LABEL_CLASS}>
          Tiêu đề bài viết <span className="text-rose-500">*</span>
        </label>
        <Input
          id="quick-title"
          value={title}
          aria-invalid={Boolean(errors.title)}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          placeholder="VD: Sinh viên EPU chung tay tiết kiệm năng lượng..."
          className={FIELD_CLASS}
        />
        {errors.title && <p role="alert" className="text-xs text-rose-500">{errors.title}</p>}
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="quick-excerpt" className={LABEL_CLASS}>
            Tóm tắt bài viết <span className="text-rose-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            {replaced !== null && !generating && (
              <button
                type="button"
                onClick={() => {
                  setExcerpt(replaced);
                  setReplaced(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Lấy lại bản trước
              </button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={generating}
              onClick={generateSummary}
              className="h-8 border-[#0866F5]/40 text-xs text-[#0866F5] dark:text-[#5BA4FF]"
            >
              {generating ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              )}
              {generating ? "Đang tóm tắt..." : "Tạo tóm tắt bằng AI"}
            </Button>
          </div>
        </div>
        <textarea
          id="quick-excerpt"
          rows={3}
          value={excerpt}
          readOnly={generating}
          aria-busy={generating}
          aria-invalid={Boolean(errors.excerpt)}
          onChange={(e) => {
            setExcerpt(e.target.value);
            setErrors((prev) => ({ ...prev, excerpt: undefined }));
          }}
          placeholder="Tự viết tóm tắt, hoặc dán nội dung bên dưới rồi để AI tóm tắt và chỉnh lại..."
          className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 read-only:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
        />
        {aiError && <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">{aiError}</p>}
        {errors.excerpt && <p role="alert" className="text-xs text-rose-500">{errors.excerpt}</p>}
      </div>

      <div className="space-y-1.5">
        <span id="quick-content-label" className={LABEL_CLASS}>
          Nội dung chi tiết <span className="text-rose-500">*</span>
        </span>
        <RichTextEditor
          labelledBy="quick-content-label"
          invalid={Boolean(errors.content)}
          placeholder="Soạn thảo hoặc dán nội dung từ Word, trang web, Google Docs..."
          onChange={(value) => {
            setContent(value);
            setAiError(null);
            setErrors((prev) => ({ ...prev, content: undefined }));
          }}
        />
        {errors.content && <p role="alert" className="text-xs text-rose-500">{errors.content}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="quick-source" className={LABEL_CLASS}>
          Đơn vị / Nguồn tin
        </label>
        <Input id="quick-source" value={source} onChange={(e) => setSource(e.target.value)} className={FIELD_CLASS} />
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={generating} className="bg-[#0866F5] hover:bg-[#0757D6] text-white">
          Tạo bài viết
        </Button>
      </DialogFooter>
    </form>
  );
}
