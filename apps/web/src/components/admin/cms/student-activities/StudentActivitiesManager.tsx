"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ADMIN_ACTIVITY_IMAGE_PRESETS,
  ADMIN_ACTIVITY_TOPICS,
  formatIsoToDisplayDate,
  MOCK_ADMIN_STUDENT_ACTIVITIES,
  type AdminActivityStatus,
  type AdminActivityTopic,
  type AdminStudentActivity,
} from "@/data/adminStudentActivitiesMock";
import { toParagraphs, uniqueSlug } from "@/lib/studentActivities";
import { cn } from "@/lib/utils";
import { StudentActivityFormDialog, type StudentActivityFormValues } from "./StudentActivityFormDialog";
import { StudentActivityQuickCreateDialog, type QuickCreateValues } from "./StudentActivityQuickCreateDialog";
import { StudentActivityPreviewDialog } from "./StudentActivityPreviewDialog";
import { StudentActivityDeleteDialog } from "./StudentActivityDeleteDialog";

type SortMode = "newest" | "views" | "title";

const STATUS_META: Record<
  AdminActivityStatus,
  { label: string; badgeClass: string }
> = {
  published: {
    label: "Đã xuất bản",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  },
  pending: {
    label: "Chờ duyệt",
    badgeClass:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  },
  draft: {
    label: "Bản nháp",
    badgeClass:
      "bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-400/25",
  },
  archived: {
    label: "Lưu trữ",
    badgeClass:
      "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25",
  },
};

const PAGE_SIZE = 7;

export function StudentActivitiesManager() {
  const [items, setItems] = useState<AdminStudentActivity[]>(MOCK_ADMIN_STUDENT_ACTIVITIES);
  const [statusFilter, setStatusFilter] = useState<AdminActivityStatus | "all">("all");
  const [topicFilter, setTopicFilter] = useState<AdminActivityTopic | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminStudentActivity | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminStudentActivity | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; title: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3000);
  };

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (topicFilter !== "all" && item.topic !== topicFilter) return false;
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.excerpt.toLowerCase().includes(query) ||
        item.author.toLowerCase().includes(query) ||
        item.topic.toLowerCase().includes(query)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === "views") return b.views - a.views;
      if (sortMode === "title") return a.title.localeCompare(b.title, "vi");
      return b.publishedDate.localeCompare(a.publishedDate);
    });
  }, [items, statusFilter, topicFilter, searchQuery, sortMode]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const statusTabs: { id: AdminActivityStatus | "all"; label: string; count: number }[] = [
    { id: "all", label: "Tất cả", count: items.length },
    { id: "published", label: "Đã xuất bản", count: items.filter((i) => i.status === "published").length },
    { id: "pending", label: "Chờ duyệt", count: items.filter((i) => i.status === "pending").length },
    { id: "draft", label: "Bản nháp", count: items.filter((i) => i.status === "draft").length },
    { id: "archived", label: "Lưu trữ", count: items.filter((i) => i.status === "archived").length },
  ];

  const allVisibleSelected =
    paginatedItems.length > 0 && paginatedItems.every((i) => selectedIds.includes(i.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(paginatedItems.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...paginatedItems.map((i) => i.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: AdminStudentActivity) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleSaveForm = (values: StudentActivityFormValues) => {
    const paragraphs = toParagraphs(values.contentText);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const displayDate = formatIsoToDisplayDate(values.publishedDate);
    const updatedAt = `${displayDate} ${hh}:${mm}`;

    if (editingItem) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === editingItem.id
            ? {
                ...item,
                title: values.title,
                slug: values.slug,
                topic: values.topic,
                status: values.status,
                featured: values.featured,
                author: values.author,
                source: values.source,
                publishedDate: values.publishedDate,
                displayDate,
                image: values.image,
                excerpt: values.excerpt,
                content: paragraphs,
                contentHtml: values.contentHtml,
                updatedAt,
              }
            : item
        )
      );
      notify(`Đã cập nhật bài viết “${values.title}”.`);
    } else {
      const newItem: AdminStudentActivity = {
        id: `act-${Date.now()}`,
        title: values.title,
        slug: values.slug,
        topic: values.topic,
        status: values.status,
        featured: values.featured,
        author: values.author,
        source: values.source,
        publishedDate: values.publishedDate,
        displayDate,
        image: values.image,
        excerpt: values.excerpt,
        content: paragraphs,
        updatedAt,
        views: 0,
      };
      setItems((prev) => [newItem, ...prev]);
      setPage(1);
      notify(`Đã tạo bài viết mới “${values.title}”.`);
    }
  };

  const handleQuickCreate = (values: QuickCreateValues) => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const publishedDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const displayDate = formatIsoToDisplayDate(publishedDate);
    const newItem: AdminStudentActivity = {
      id: `act-${now.getTime()}`,
      title: values.title,
      slug: uniqueSlug(values.title, items.map((item) => item.slug)),
      topic: "Hoạt động sinh viên",
      status: "draft",
      featured: false,
      author: values.author || values.source,
      source: values.source,
      publishedDate,
      displayDate,
      image: ADMIN_ACTIVITY_IMAGE_PRESETS[0].src,
      excerpt: values.excerpt,
      content: toParagraphs(values.contentText),
      contentHtml: values.contentHtml,
      updatedAt: `${displayDate} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      views: 0,
    };
    setItems((prev) => [newItem, ...prev]);
    setPage(1);
    notify(`Đã tạo bản nháp “${values.title}”.`);
  };

  const handleToggleFeatured = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, featured: !item.featured } : item))
    );
  };

  const handleChangeStatus = (ids: string[], nextStatus: AdminActivityStatus) => {
    const idSet = new Set(ids);
    setItems((prev) =>
      prev.map((item) => (idSet.has(item.id) ? { ...item, status: nextStatus } : item))
    );
    setSelectedIds([]);
    notify(`Đã chuyển ${ids.length} bài viết sang trạng thái “${STATUS_META[nextStatus].label}”.`);
  };

  const handleDuplicate = (sourceItem: AdminStudentActivity) => {
    const copy: AdminStudentActivity = {
      ...sourceItem,
      id: `act-${Date.now()}`,
      title: `${sourceItem.title} (Bản sao)`,
      slug: `${sourceItem.slug}-ban-sao`,
      status: "draft",
      featured: false,
      views: 0,
      hasPublicRoute: false,
      updatedAt: "Vừa xong",
    };
    setItems((prev) => [copy, ...prev]);
    notify("Đã nhân bản bài viết ở trạng thái Bản nháp.");
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const idSet = new Set(deleteTarget.ids);
    setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    notify(`Đã xóa ${deleteTarget.ids.length} bài viết khỏi danh sách mẫu.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Quản lý bài viết Hoạt động sinh viên
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Soạn thảo, kiểm duyệt, ghim nổi bật và quản lý trạng thái xuất bản các bài viết hiển thị trên chuyên mục Sinh viên.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-nowrap">
          <Button variant="outline" asChild className="rounded-xl border-slate-200 dark:border-slate-700">
            <Link href="/sinhvien/hoatdongsinhvien" target="_blank">
              <ExternalLink className="h-4 w-4 mr-2" />
              Xem trang công khai
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setQuickOpen(true)}
            className="rounded-xl border-[#0866F5]/40 text-[#0866F5] dark:text-[#5BA4FF]"
          >
            <Zap className="h-4 w-4 mr-2" />
            Tạo nhanh
          </Button>
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="rounded-xl bg-[#0866F5] hover:bg-[#0757D6] text-white shadow-sm"
          >
            <Plus className="h-4 w-4 mr-2" />
            Tạo bài viết mới
          </Button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
            className="p-1 rounded-md hover:bg-emerald-500/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1A33]/90 shadow-sm overflow-hidden">
        {/* Status Tabs + Filters */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              {statusTabs.map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.id);
                      setPage(1);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer",
                      isActive
                        ? "bg-[#0866F5] text-white"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Hiển thị {filteredItems.length} / {items.length} bài viết
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tiêu đề, mô tả, tác giả hoặc chủ đề..."
                className="pl-9 bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Lọc theo chủ đề"
                value={topicFilter}
                onChange={(e) => {
                  setTopicFilter(e.target.value as AdminActivityTopic | "all");
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="all">Tất cả chủ đề</option>
                {ADMIN_ACTIVITY_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sắp xếp bài viết"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="newest">Mới nhất</option>
                <option value="views">Lượt xem cao nhất</option>
                <option value="title">Tiêu đề A–Z</option>
              </select>
            </div>
          </div>

          {/* Bulk Selection Bar */}
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0866F5]/30 bg-[#0866F5]/8 px-3.5 py-2">
              <span className="text-xs font-semibold text-[#0866F5]">
                Đã chọn {selectedIds.length} bài viết
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleChangeStatus(selectedIds, "published")}
                  className="h-7 text-xs"
                >
                  <Send className="h-3.5 w-3.5 mr-1" />
                  Xuất bản
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleChangeStatus(selectedIds, "archived")}
                  className="h-7 text-xs"
                >
                  <Archive className="h-3.5 w-3.5 mr-1" />
                  Lưu trữ
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    setDeleteTarget({
                      ids: selectedIds,
                      title: `${selectedIds.length} bài viết Hoạt động sinh viên đang được chọn.`,
                    })
                  }
                  className="h-7 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Xóa
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Table */}
        {paginatedItems.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
              Không tìm thấy bài viết phù hợp
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setStatusFilter("all");
                setTopicFilter("all");
                setSearchQuery("");
                setPage(1);
              }}
            >
              Đặt lại bộ lọc
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-900/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả bài viết trang này"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-[#0866F5] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 min-w-[320px]">Bài viết</th>
                  <th className="py-3 px-3 whitespace-nowrap">Chủ đề</th>
                  <th className="py-3 px-3 whitespace-nowrap">Trạng thái</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Nổi bật</th>
                  <th className="py-3 px-3 whitespace-nowrap">Cập nhật</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Lượt xem</th>
                  <th className="py-3 pl-2 pr-4 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {paginatedItems.map((item) => {
                  const statusMeta = STATUS_META[item.status];
                  const isChecked = selectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={cn(
                        "transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-900/40",
                        isChecked && "bg-[#0866F5]/5"
                      )}
                    >
                      <td className="py-3.5 pl-4 pr-2 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Chọn bài viết ${item.title}`}
                          checked={isChecked}
                          onChange={() => toggleSelectRow(item.id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-slate-600 accent-[#0866F5] cursor-pointer"
                        />
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex items-start gap-3">
                          <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              sizes="96px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#0866F5] line-clamp-1 transition-colors"
                            >
                              {item.title}
                            </button>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                              {item.excerpt}
                            </p>
                            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                              <span>{item.author}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono truncate max-w-[220px]">/{item.slug}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          {item.topic}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                            statusMeta.badgeClass
                          )}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(item.id)}
                          aria-label={item.featured ? "Bỏ ghim nổi bật" : "Ghim nổi bật"}
                          title={item.featured ? "Đang ghim nổi bật" : "Ghim nổi bật"}
                          className={cn(
                            "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                            item.featured
                              ? "text-amber-500 bg-amber-500/12"
                              : "text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          )}
                        >
                          <Star className={cn("h-4 w-4", item.featured && "fill-current")} />
                        </button>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                          {item.displayDate}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {item.updatedAt}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                          {item.views.toLocaleString("vi-VN")}
                        </span>
                      </td>

                      <td className="py-3.5 pl-2 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => setPreviewItem(item)}
                            title="Xem trước"
                            className="h-8 w-8 text-slate-500 hover:text-[#0866F5]"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => handleOpenEdit(item)}
                            title="Chỉnh sửa"
                            className="h-8 w-8 text-slate-500 hover:text-[#0866F5]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label={`Tùy chọn bài viết ${item.title}`}
                                className="h-8 w-8 text-slate-500"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              {item.status !== "published" ? (
                                <DropdownMenuItem
                                  onClick={() => handleChangeStatus([item.id], "published")}
                                  className="cursor-pointer"
                                >
                                  <Send className="h-4 w-4 mr-2 text-emerald-500" />
                                  Xuất bản ngay
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() => handleChangeStatus([item.id], "draft")}
                                  className="cursor-pointer"
                                >
                                  <Archive className="h-4 w-4 mr-2 text-amber-500" />
                                  Chuyển về bản nháp
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => handleDuplicate(item)}
                                className="cursor-pointer"
                              >
                                <Copy className="h-4 w-4 mr-2" />
                                Nhân bản bài viết
                              </DropdownMenuItem>
                              {item.hasPublicRoute && (
                                <DropdownMenuItem asChild className="cursor-pointer">
                                  <Link href={`/sinhvien/bai-viet/${item.slug}`} target="_blank">
                                    <ExternalLink className="h-4 w-4 mr-2" />
                                    Mở trang công khai
                                  </Link>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  setDeleteTarget({ ids: [item.id], title: item.title })
                                }
                                className="cursor-pointer text-rose-600 dark:text-rose-400 focus:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Xóa bài viết
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              Trang {safePage} / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 text-xs"
              >
                Trước
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 text-xs"
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <StudentActivityFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        onSubmit={handleSaveForm}
      />

      <StudentActivityQuickCreateDialog
        open={quickOpen}
        onOpenChange={setQuickOpen}
        onSubmit={handleQuickCreate}
      />

      <StudentActivityPreviewDialog
        item={previewItem}
        onOpenChange={(open) => {
          if (!open) setPreviewItem(null);
        }}
        onEdit={handleOpenEdit}
      />

      <StudentActivityDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        titleText={deleteTarget?.title ?? ""}
        count={deleteTarget?.ids.length ?? 0}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
