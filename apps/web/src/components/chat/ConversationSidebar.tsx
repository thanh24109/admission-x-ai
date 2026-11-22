"use client";

import React, { useState } from "react";
import { Plus, MessageSquare, Pencil, Trash2, Check, X, AlertCircle } from "lucide-react";
import { AcademicConversation } from "@/types/chat";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ConversationSidebarProps {
  conversations: AcademicConversation[];
  /** Null: a new conversation, not saved yet. */
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  isLoading?: boolean;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  className?: string;
}

export function ConversationSidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onDeleteConversation,
  isLoading = false,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  className = "",
}: ConversationSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const startRename = (conv: AcademicConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const handleSaveRename = (id: string, e?: React.FormEvent) => {
    e?.preventDefault();
    if (editingTitle.trim()) {
      onRenameConversation(id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const startDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingId(id);
  };

  const confirmDelete = () => {
    if (deletingId) {
      onDeleteConversation(deletingId);
      setDeletingId(null);
    }
  };

  const conversationToDelete = conversations.find((c) => c.id === deletingId);

  return (
    <>
      <div
        className={cn(
          "flex flex-col h-full bg-white dark:bg-[#0A1730] border-r border-[#E3ECF8] dark:border-[#1E3250]",
          className
        )}
      >
        {/* Top: + Hội thoại mới button */}
        <div className="p-3.5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <button
            type="button"
            onClick={onNewConversation}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white font-semibold text-sm shadow-xs hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Hội thoại mới</span>
          </button>
        </div>

        {/* Scrollable Conversation List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 no-scrollbar">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              {isLoading ? "Đang tải cuộc trò chuyện..." : "Chưa có cuộc trò chuyện nào. Đặt câu hỏi để bắt đầu."}
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isEditing = editingId === conv.id;

              return (
                <div
                  key={conv.id}
                  onClick={() => onSelectConversation(conv.id)}
                  className={`group relative p-3.5 transition-colors cursor-pointer select-none ${
                    isActive
                      ? "bg-[#EBF3FE] dark:bg-[#122A4E]"
                      : "hover:bg-[#F4F8FD] dark:hover:bg-[#10213B]"
                  }`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveRename(conv.id, e)}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        autoFocus
                        className="flex-1 px-2 py-1 text-xs font-semibold rounded-md bg-white dark:bg-[#071328] border border-[#0866F5] text-[#07164F] dark:text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="p-1 rounded text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        title="Lưu"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelRename}
                        className="p-1 rounded text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Hủy"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {/* Title row */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs md:text-sm font-semibold truncate flex-1 ${
                            isActive
                              ? "text-[#0866F5] dark:text-[#3B82F6]"
                              : "text-[#07164F] dark:text-slate-100"
                          }`}
                          title={conv.title}
                        >
                          {conv.title}
                        </span>

                        {/* Action buttons (always visible on active, visible on hover for others) */}
                        <div
                          className={`flex items-center gap-1 shrink-0 ${
                            isActive
                              ? "opacity-100"
                              : "opacity-0 group-hover:opacity-100"
                          } transition-opacity`}
                        >
                          <button
                            type="button"
                            onClick={(e) => startRename(conv, e)}
                            className="p-1 rounded text-slate-400 hover:text-[#0866F5] dark:hover:text-[#3B82F6] hover:bg-white dark:hover:bg-[#1A335C] transition-colors"
                            title="Đổi tên hội thoại"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => startDelete(conv.id, e)}
                            className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-white dark:hover:bg-[#1A335C] transition-colors"
                            title="Xóa hội thoại"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Subtitle row: 2 tin • Vừa xong */}
                      <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        <span>{conv.messageCount} tin</span>
                        <span>•</span>
                        <span>{conv.updatedAt}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
          {hasMore && (
            <div className="p-3">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={isLoadingMore}
                className="w-full h-8 rounded-lg text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:bg-[#F4F8FD] dark:hover:bg-[#10213B] disabled:opacity-60 cursor-pointer"
              >
                {isLoadingMore ? "Đang tải..." : "Tải thêm"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog for Deleting Conversation */}
      <Dialog open={Boolean(deletingId)} onOpenChange={(open) => !open && setDeletingId(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-[#0A1730] border-[#E3ECF8] dark:border-[#1E3250]">
          <DialogHeader>
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-5 h-5" />
              <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
                Xác nhận xóa hội thoại
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-[#64748B] dark:text-[#94A3B8] pt-2">
              Bạn có chắc chắn muốn xóa hội thoại &quot;
              <span className="font-semibold text-[#07164F] dark:text-white">
                {conversationToDelete?.title}
              </span>
              &quot;? Thao tác này sẽ xóa toàn bộ nội dung tin nhắn của phiên trao đổi này.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <button
              type="button"
              onClick={() => setDeletingId(null)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-colors"
            >
              Xóa hội thoại
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
