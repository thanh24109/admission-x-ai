"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type?: ToastType;
}

interface ToastContextType {
  toast: (options: { title: string; description?: string; type?: ToastType }) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      type = "success",
    }: {
      title: string;
      description?: string;
      type?: ToastType;
    }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, type }]);

      setTimeout(() => {
        removeToast(id);
      }, 4000);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ toast, removeToast }}>
      {children}
      {/* Toast Render Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            aria-live="polite"
            className={cn(
              "pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl shadow-lg border backdrop-blur-md transition-all duration-200 animate-in fade-in slide-in-from-bottom-3",
              t.type === "success" &&
                "bg-white/95 dark:bg-[#0E1F38]/95 border-emerald-200 dark:border-emerald-800 text-slate-900 dark:text-white",
              t.type === "error" &&
                "bg-white/95 dark:bg-[#0E1F38]/95 border-rose-200 dark:border-rose-800 text-slate-900 dark:text-white",
              t.type === "warning" &&
                "bg-white/95 dark:bg-[#0E1F38]/95 border-amber-200 dark:border-amber-800 text-slate-900 dark:text-white",
              t.type === "info" &&
                "bg-white/95 dark:bg-[#0E1F38]/95 border-blue-200 dark:border-blue-800 text-slate-900 dark:text-white"
            )}
          >
            <div className="shrink-0 mt-0.5">
              {t.type === "success" && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              {t.type === "error" && (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              )}
              {t.type === "warning" && (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              )}
              {t.type === "info" && (
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold leading-tight">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-normal">
                  {t.description}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => removeToast(t.id)}
              className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    // Return safe fallback if not wrapped in provider
    return {
      toast: ({ title }: { title: string }) => console.log(`[Toast]: ${title}`),
      removeToast: () => {},
    };
  }
  return context;
}

