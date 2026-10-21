"use client";

import React, { useState } from "react";
import {
  Pencil,
  Bookmark,
  BookmarkCheck,
  MoreHorizontal,
  Share2,
  Copy,
  Trash2,
  MessageSquare,
  FileText,
  Check,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AcademicChatHeaderProps {
  title: string;
  onRenameTitle?: (newTitle: string) => void;
  onToggleMobileConversations?: () => void;
  onToggleMobileCitations?: () => void;
  onClearMessages?: () => void;
}

export function AcademicChatHeader({
  title,
  onRenameTitle,
  onToggleMobileConversations,
  onToggleMobileCitations,
  onClearMessages,
}: AcademicChatHeaderProps) {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(title);
  const [copied, setCopied] = useState(false);

  const handleStartEdit = () => {
    setEditValue(title);
    setIsEditing(true);
  };

  const handleSaveEdit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (editValue.trim() && onRenameTitle) {
      onRenameTitle(editValue.trim());
    }
    setIsEditing(false);
  };

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex items-center justify-between h-14 sm:h-16 px-4 md:px-6 bg-white dark:bg-[#0A1730] border-b border-[#E3ECF8] dark:border-[#1E3250] shrink-0">
      {/* 1. Left: Mobile Toggle & Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 mr-2">
        {/* Mobile toggle conversations button */}
        {onToggleMobileConversations && (
          <button
            type="button"
            onClick={onToggleMobileConversations}
            className="p-2 -ml-2 rounded-xl text-slate-500 hover:text-[#0866F5] dark:text-slate-400 dark:hover:text-white lg:hidden"
            title="Mở danh sách hội thoại"
          >
            <MessageSquare className="w-5 h-5" />
          </button>
        )}

        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="flex items-center gap-2 flex-1 max-w-lg">
            <input
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              autoFocus
              className="w-full px-2.5 py-1 text-sm font-bold text-[#07164F] dark:text-white bg-slate-50 dark:bg-[#0E1B33] border border-[#0866F5] rounded-lg focus:outline-none"
            />
            <button
              type="submit"
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
              title="Lưu"
            >
              <Check className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <h1
              className="text-sm sm:text-base font-bold text-[#07164F] dark:text-white truncate"
              title={title}
            >
              {title}
            </h1>
            {onRenameTitle && (
              <button
                type="button"
                onClick={handleStartEdit}
                className="p-1 rounded-md text-slate-400 hover:text-[#0866F5] dark:hover:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-[#12223C] transition-colors shrink-0"
                title="Đổi tiêu đề hội thoại"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. Right: Action Buttons */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Mobile toggle citation panel */}
        {onToggleMobileCitations && (
          <button
            type="button"
            onClick={onToggleMobileCitations}
            className="p-2 rounded-xl text-slate-500 hover:text-[#0866F5] dark:text-slate-400 dark:hover:text-white xl:hidden flex items-center gap-1 text-xs font-semibold"
            title="Xem nguồn trích dẫn"
          >
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Trích dẫn</span>
          </button>
        )}

        {/* Bookmark Action */}
        <button
          type="button"
          onClick={() => setIsBookmarked((prev) => !prev)}
          className={`p-2 rounded-xl border border-transparent transition-colors ${
            isBookmarked
              ? "text-[#0866F5] dark:text-[#3B82F6] bg-[#EBF3FE] dark:bg-[#122A4E]"
              : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F4F8FD] dark:hover:bg-[#12223C]"
          }`}
          title={isBookmarked ? "Đã lưu dấu trang" : "Lưu vào dấu trang"}
          aria-label="Lưu dấu trang"
        >
          {isBookmarked ? (
            <BookmarkCheck className="w-4 h-4 fill-current" />
          ) : (
            <Bookmark className="w-4 h-4" />
          )}
        </button>

        {/* More options dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="p-2 rounded-xl text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-colors"
              aria-label="Tùy chọn khác"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-48 p-1.5 bg-white dark:bg-[#0F1E38] border-[#E3ECF8] dark:border-[#1E3250] shadow-lg rounded-xl text-xs"
          >
            <DropdownMenuItem
              onClick={handleCopyLink}
              className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-200 cursor-pointer rounded-lg hover:bg-[#F4F8FD] dark:hover:bg-[#172D4D]"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-600 font-medium">Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>Sao chép liên kết</span>
                </>
              )}
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={handleCopyLink}
              className="flex items-center gap-2 px-3 py-2 text-slate-700 dark:text-slate-200 cursor-pointer rounded-lg hover:bg-[#F4F8FD] dark:hover:bg-[#172D4D]"
            >
              <Share2 className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Chia sẻ hội thoại</span>
            </DropdownMenuItem>

            {onClearMessages && (
              <DropdownMenuItem
                onClick={onClearMessages}
                className="flex items-center gap-2 px-3 py-2 text-rose-600 dark:text-rose-400 cursor-pointer rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa nội dung</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
