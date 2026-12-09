"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FadeUp } from "./FadeUp";
import { getStudentPosts, type StudentPostTabId } from "@/data/studentPostsMock";

interface StudentPostsListProps {
  activeTab: StudentPostTabId;
  /** Articles shown at first and added by each "Xem thêm". */
  pageSize?: number;
}

/**
 * Article list of /sinhvien, cloned from epu.edu.vn: horizontal cards that fade up into view
 * one after another (100 ms apart, capped at 1 s), lift on hover, and a "Xem thêm" button
 * instead of page numbers. The page re-mounts it on a tab change, so the cards animate again.
 */
export function StudentPostsList({ activeTab, pageSize = 10 }: StudentPostsListProps) {
  const posts = useMemo(() => getStudentPosts(activeTab), [activeTab]);
  const [count, setCount] = useState(pageSize);
  const visible = posts.slice(0, count);

  if (posts.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-32 text-center">
        <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100">Chưa có bài viết</h3>
        <p className="text-slate-400">Chưa có dữ liệu cho chuyên mục này.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {visible.map((post, index) => (
        <FadeUp key={post.id} delay={Math.min(index, 10) * 100} className="h-full">
          <Link
            href={`/sinhvien/bai-viet/${post.slug}`}
            className="group flex h-full flex-col md:flex-row overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all duration-500 ease-out hover:-translate-y-1 hover:border-slate-200 dark:hover:border-slate-700 hover:shadow-[0_20px_40px_-12px_rgba(15,23,42,0.12)]"
          >
            <div className="relative aspect-video w-full md:w-64 shrink-0 overflow-hidden bg-slate-50 dark:bg-slate-800">
              <Image
                src={post.image}
                alt={post.title}
                fill
                sizes="(min-width: 768px) 256px, 100vw"
                priority={index < 4}
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-3 sm:p-4 md:p-5">
              <div>
                <h2 className="mb-1.5 line-clamp-2 text-sm md:text-[15px] font-semibold leading-snug md:leading-tight text-slate-900 dark:text-slate-100 transition-colors group-hover:text-school-navy dark:group-hover:text-amber-400">
                  {post.title}
                </h2>
                <p className="mb-1 hidden md:line-clamp-2 text-xs font-light leading-relaxed text-slate-500 dark:text-slate-400">
                  {post.excerpt}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 md:gap-3">
                <span className="inline-flex items-center rounded-full bg-slate-50 dark:bg-slate-800 px-2 md:px-3 py-1 text-[0.55rem] uppercase tracking-widest text-slate-600 dark:text-slate-300 ring-1 ring-inset ring-slate-500/10 transition-colors group-hover:bg-slate-100 dark:group-hover:bg-slate-700">
                  {post.category}
                </span>
                <span className="whitespace-nowrap text-[0.65rem] text-slate-400 dark:text-slate-500 tabular-nums">
                  {post.displayDate}
                </span>
              </div>
            </div>
          </Link>
        </FadeUp>
      ))}

      {count < posts.length && (
        <div className="col-span-full mt-4 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setCount((c) => c + pageSize)}
            className="inline-flex min-w-40 items-center justify-center rounded-full bg-school-navy px-6 py-2.5 text-sm font-medium text-white transition hover:bg-school-navy/90"
          >
            Xem thêm
          </button>
        </div>
      )}
    </div>
  );
}
