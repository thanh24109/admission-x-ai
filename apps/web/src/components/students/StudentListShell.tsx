"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { STUDENT_POST_TABS, type StudentPostTabId } from "@/data/studentPostsMock";
import { StudentCategoryTabs } from "./StudentCategoryTabs";
import { StudentPostsList } from "./StudentPostsList";

export function studentTabForPath(pathname: string | null): StudentPostTabId {
  const match = STUDENT_POST_TABS.find((tab) => tab.id !== "all" && pathname?.startsWith(tab.href));
  return match?.id ?? "all";
}

interface StudentTabsContextValue {
  activeTab: StudentPostTabId;
  setOptimisticTab: (tab: StudentPostTabId | null) => void;
}

const StudentTabsContext = createContext<StudentTabsContextValue | null>(null);

export function useStudentTabs() {
  return useContext(StudentTabsContext);
}

/**
 * Persistent shell for /sinhvien, /sinhvien/hoatdongsinhvien, and /sinhvien/cauhoithuonggap.
 * Keeping both the category tabs and AnimatePresence mounted in the (list) layout lets the
 * active pill glide immediately on click and lets outgoing/incoming article lists cross-transition
 * smoothly instead of unmounting abruptly on Next.js route changes.
 */
export function StudentListShell({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const routeTab = studentTabForPath(pathname);
  const [optimisticTab, setOptimisticTab] = useState<StudentPostTabId | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setOptimisticTab((current) => (current === routeTab ? null : current));
  }, [routeTab]);

  const activeTab = optimisticTab ?? routeTab;

  return (
    <StudentTabsContext.Provider value={{ activeTab, setOptimisticTab }}>
      <div className="pt-1 pb-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="pointer-events-none sticky top-[70px] z-40 mb-4 pt-2">
            <div className="pointer-events-auto w-full">
              <StudentCategoryTabs />
            </div>
          </div>

          <div className="relative z-0 mt-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, transition: { duration: 0.12, ease: "easeOut" } }
                    : { opacity: 0, y: -6, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }
                }
              >
                <StudentPostsList activeTab={activeTab} />
              </motion.div>
            </AnimatePresence>
            {children}
          </div>
        </div>
      </div>
    </StudentTabsContext.Provider>
  );
}
