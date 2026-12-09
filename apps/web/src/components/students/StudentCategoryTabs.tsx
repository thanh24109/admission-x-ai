"use client";

import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { STUDENT_POST_TABS, type StudentPostTabId } from "@/data/studentPostsMock";

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function rectOf(el: HTMLElement): Rect {
  return { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
}

function tabForPath(pathname: string | null): StudentPostTabId {
  const match = STUDENT_POST_TABS.find((tab) => tab.id !== "all" && pathname?.startsWith(tab.href));
  return match?.id ?? "all";
}

/**
 * Category tabs of /sinhvien, as on epu.edu.vn: a navy pill slides under the active tab
 * (300 ms ease-out), a light pill follows the pointer (150 ms), and switching tabs navigates
 * without scrolling. It lives in the (list) layout so it stays mounted between the two pages,
 * which is what lets the pill slide instead of jumping.
 */
export function StudentCategoryTabs() {
  const pathname = usePathname();
  const activeTab = tabForPath(pathname);
  const listRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<StudentPostTabId, HTMLAnchorElement | null>>>({});
  const [active, setActive] = useState<Rect | null>(null);
  const [hover, setHover] = useState<Rect | null>(null);

  const measure = useCallback(() => {
    const el = tabRefs.current[activeTab];
    if (!el) return;
    setActive(rectOf(el));
    const scroller = listRef.current?.parentElement;
    scroller?.scrollTo({ left: el.offsetLeft - scroller.offsetWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  }, [activeTab]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  return (
    <div className="inline-block max-w-full rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 p-1 shadow-[0_4px_20px_rgba(15,23,42,0.03)] backdrop-blur-md">
      <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div
          ref={listRef}
          role="tablist"
          aria-label="Lọc theo danh mục"
          className="relative inline-flex w-max items-center gap-0.5 rounded-full"
          onMouseLeave={() => setHover(null)}
        >
          {hover && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-0 rounded-full bg-slate-200/60 dark:bg-slate-700/50 transition-all duration-150 ease-out"
              style={hover}
            />
          )}
          {active && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-0 rounded-full bg-school-navy dark:bg-amber-400 shadow-[0_4px_12px_rgba(15,23,42,0.15)] transition-all duration-300 ease-out"
              style={active}
            >
              <span className="absolute inset-0 rounded-full bg-gradient-to-b from-white/10 to-transparent" />
            </div>
          )}
          {STUDENT_POST_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <Link
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                href={tab.href}
                scroll={false}
                role="tab"
                aria-selected={isActive}
                onMouseEnter={(e) => setHover(rectOf(e.currentTarget))}
                className={cn(
                  "relative z-10 shrink-0 rounded-full px-4 sm:px-5 py-2 text-sm font-medium tracking-tight whitespace-nowrap transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-school-navy/40",
                  isActive
                    ? active
                      ? "text-white dark:text-amber-950"
                      : "bg-school-navy text-white dark:bg-amber-400 dark:text-amber-950"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
