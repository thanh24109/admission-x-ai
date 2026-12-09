"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

interface AdminThemeToggleProps {
  className?: string;
}

const SLIDE_TRANSITION = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

/**
 * Pill switch for Light / Dark theme in Admin and Staff headers.
 * Uses `motion/react` inline transforms rather than CSS transitions so the thumb
 * still glides smoothly left <-> right even when ThemeProvider uses `disableTransitionOnChange`.
 */
export function AdminThemeToggle({ className }: AdminThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={cn(
          "flex items-center p-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#071326] w-[76px] h-[36px]",
          className
        )}
      >
        <div className="w-8 h-7 rounded-full bg-white shadow-sm flex items-center justify-center">
          <Sun className="w-4 h-4 text-amber-500" />
        </div>
      </div>
    );
  }

  const isDark = resolvedTheme === "dark" || theme === "dark";

  const handleToggle = () => {
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Chuyển đổi giao diện Sáng / Tối"
      title={`Chuyển sang giao diện ${isDark ? "Sáng" : "Tối"}`}
      onClick={handleToggle}
      className={cn(
        "relative flex items-center justify-between p-1 rounded-full cursor-pointer select-none",
        "w-[76px] h-[36px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#238BFF]/60",
        isDark
          ? "bg-[#071326] border border-[#253B5B] shadow-inner"
          : "bg-[#F0F5FD] border border-[#D5E3F7] shadow-inner",
        className
      )}
    >
      {/* Sliding Active Pill Indicator */}
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ x: isDark ? 34 : 0 }}
        transition={prefersReducedMotion ? { duration: 0.01 } : SLIDE_TRANSITION}
        className={cn(
          "pointer-events-none absolute top-1 left-1 bottom-1 w-[32px] rounded-full flex items-center justify-center",
          isDark
            ? "bg-[#238BFF] shadow-[0_2px_10px_rgba(35,139,255,0.45)]"
            : "bg-white shadow-[0_1px_3px_rgba(15,23,42,0.14)]"
        )}
      />

      {/* Sun Icon (Left) */}
      <motion.span
        initial={false}
        animate={
          prefersReducedMotion
            ? { opacity: !isDark ? 1 : 0.65 }
            : {
                scale: !isDark ? 1 : 0.88,
                rotate: !isDark ? 0 : -25,
                opacity: !isDark ? 1 : 0.7,
              }
        }
        transition={prefersReducedMotion ? { duration: 0.1 } : SLIDE_TRANSITION}
        className={cn(
          "relative z-10 flex items-center justify-center w-[32px] h-[28px]",
          !isDark ? "text-amber-500" : "text-slate-400 hover:text-slate-200"
        )}
      >
        <Sun className="w-4 h-4" />
      </motion.span>

      {/* Moon Icon (Right) */}
      <motion.span
        initial={false}
        animate={
          prefersReducedMotion
            ? { opacity: isDark ? 1 : 0.65 }
            : {
                scale: isDark ? 1 : 0.88,
                rotate: isDark ? 0 : 20,
                opacity: isDark ? 1 : 0.7,
              }
        }
        transition={prefersReducedMotion ? { duration: 0.1 } : SLIDE_TRANSITION}
        className={cn(
          "relative z-10 flex items-center justify-center w-[32px] h-[28px]",
          isDark ? "text-white" : "text-slate-400 hover:text-slate-600"
        )}
      >
        <Moon className="w-4 h-4" />
      </motion.span>
    </button>
  );
}
