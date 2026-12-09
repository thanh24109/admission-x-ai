"use client";

import React, { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { getStudentPosts, type StudentPostTabId } from "@/data/studentPostsMock";

interface StudentPostsListProps {
  activeTab: StudentPostTabId;
  /** Articles shown at first and added by each "Xem thêm". */
  pageSize?: number;
}

const EPU_FLY_EASE: [number, number, number, number] = [0.215, 0.61, 0.355, 1];
const MAX_STAGGER_INDEX = 8;
const STAGGER_STEP_SECONDS = 0.05;

/**
 * Article list of /sinhvien, matching epu.edu.vn's smooth tab-switch motion:
 * cards glide up 20px and fade in with a 50ms stagger over 400ms cubic-out
 * (matching Svelte's `in:fly={{ y: 20, delay: index * 50 }}`), while reduced-motion
 * users get a gentle opacity crossfade with no spatial shift.
 */
export function StudentPostsList({ activeTab, pageSize = 10 }: StudentPostsListProps) {
  const posts = useMemo(() => getStudentPosts(activeTab), [activeTab]);
  const [count, setCount] = useState(pageSize);
  const batchStartRef = useRef(0);
  const prefersReducedMotion = useReducedMotion();
  const visible = posts.slice(0, count);

  const handleLoadMore = () => {
    batchStartRef.current = count;
    setCount((c) => c + pageSize);
  };

  if (posts.length === 0) {
    return (
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: prefersReducedMotion ? 0.15 : 0.4,
          ease: EPU_FLY_EASE,
        }}
        className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-32 text-center"
      >
        <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100">Chưa có bài viết</h3>
        <p className="text-slate-400">Chưa có dữ liệu cho chuyên mục này.</p>
      </motion.div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {visible.map((post, index) => {
        const batchOffset = Math.max(0, index - batchStartRef.current);
        const staggerDelay = prefersReducedMotion
          ? 0
          : Math.min(batchOffset, MAX_STAGGER_INDEX) * STAGGER_STEP_SECONDS;

        return (
          <motion.div
            key={post.id}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.15 : 0.4,
              delay: staggerDelay,
              ease: EPU_FLY_EASE,
            }}
            className="h-full"
          >
            <Link
              href={`/sinhvien/bai-viet/${post.slug}`}
              className="group flex h-full flex-col md:flex-row overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-[transform,box-shadow,border-color] duration-500 ease-out hover:-translate-y-1 hover:border-slate-200 dark:hover:border-slate-700 hover:shadow-[0_20px_40px_-12px_rgba(15,23,42,0.12)]"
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
          </motion.div>
        );
      })}

      {count < posts.length && (
        <div className="col-span-full mt-4 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleLoadMore}
            className="inline-flex min-w-40 items-center justify-center rounded-full bg-school-navy px-6 py-2.5 text-sm font-medium text-white transition hover:bg-school-navy/90"
          >
            Xem thêm
          </button>
        </div>
      )}
    </div>
  );
}
