"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, ExternalLink, Star, UserRound } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RichTextView } from "@/components/editor/RichTextEditor";
import type { AdminStudentActivity } from "@/data/adminStudentActivitiesMock";

interface StudentActivityPreviewDialogProps {
  item: AdminStudentActivity | null;
  onOpenChange: (open: boolean) => void;
  onEdit: (item: AdminStudentActivity) => void;
}

export function StudentActivityPreviewDialog({
  item,
  onOpenChange,
  onEdit,
}: StudentActivityPreviewDialogProps) {
  if (!item) return null;

  return (
    <Dialog open={Boolean(item)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0B1A33] border-slate-200 dark:border-slate-800">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {item.topic}
            </span>
            {item.featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                <Star className="h-3 w-3 fill-current" />
                Nổi bật
              </span>
            )}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="h-3.5 w-3.5" />
              {item.displayDate}
            </span>
            <span className="inline-flex items-center gap-1">
              <UserRound className="h-3.5 w-3.5" />
              {item.author}
            </span>
          </div>
          <DialogTitle className="text-xl font-bold leading-snug text-slate-900 dark:text-white pt-1">
            {item.title}
          </DialogTitle>
          <DialogDescription className="border-l-2 border-[#0866F5] pl-3 text-sm italic text-slate-600 dark:text-slate-300">
            {item.excerpt}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800">
            <Image
              src={item.image}
              alt={item.title}
              fill
              sizes="(max-width: 768px) 100vw, 720px"
              className="object-cover"
            />
          </div>

          {item.contentHtml ? (
            <RichTextView html={item.contentHtml} />
          ) : (
            <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {item.content.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          )}

          <div className="text-right text-xs text-slate-500 dark:text-slate-400">
            Nguồn: {item.source}
          </div>
        </div>

        <DialogFooter className="gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          {item.hasPublicRoute && (
            <Button variant="outline" asChild>
              <Link href={`/sinhvien/bai-viet/${item.slug}`} target="_blank">
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                Mở trang công khai
              </Link>
            </Button>
          )}
          <Button
            type="button"
            className="bg-[#0866F5] hover:bg-[#0757D6] text-white"
            onClick={() => {
              onOpenChange(false);
              onEdit(item);
            }}
          >
            Chỉnh sửa bài viết
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
