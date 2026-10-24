"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Terminal,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { authClient, getRedirectPathForRole, NETWORK_ERROR_MESSAGE, safeNextPath } from "@/lib/auth";
import type { ApiRole, AppRole } from "@/types/auth";

interface QuickOption {
  apiRole: ApiRole;
  uiRole: AppRole;
  label: string;
  icon: LucideIcon;
  activeClass: string;
  iconClass: string;
}

const OPTIONS: QuickOption[] = [
  {
    apiRole: "ADMIN",
    uiRole: "ADMIN",
    label: "Admin",
    icon: ShieldCheck,
    activeClass: "bg-[#0B1D49] text-white border-[#0B1D49]",
    iconClass: "bg-blue-50 dark:bg-blue-950/50 text-[#0866D9] dark:text-[#388BFD]",
  },
  {
    apiRole: "ACADEMIC_STAFF",
    uiRole: "ACADEMIC_STAFF",
    label: "Cán bộ học vụ",
    icon: BookOpen,
    activeClass: "bg-[#0866D9] text-white border-[#0866D9]",
    iconClass: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400",
  },
  {
    apiRole: "STUDENT",
    uiRole: "CANDIDATE",
    label: "Sinh viên",
    icon: GraduationCap,
    activeClass: "bg-[#0866D9] text-white border-[#0866D9]",
    iconClass: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400",
  },
];

/**
 * Demo quick login on /login: one-click REAL sign-in into the seeded dev accounts.
 *
 * Rendered only when the API offers demo accounts (APP_ENV=development and
 * DEMO_LOGIN_ENABLED=true); otherwise GET /auth/demo-accounts is 404 and nothing shows.
 * No password ever reaches the browser: POST /auth/demo-login only sends the role.
 */
export function DemoQuickLogin() {
  const router = useRouter();
  const { loginAsDemo, user, role, isAuthenticated } = useAuth();

  const [demoEmails, setDemoEmails] = useState<Partial<Record<ApiRole, string>> | null>(null);
  const [pending, setPending] = useState<ApiRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    authClient.getDemoAccounts().then((accounts) => {
      if (cancelled || accounts.length === 0) return;
      setDemoEmails(Object.fromEntries(accounts.map((a) => [a.role, a.email])));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!demoEmails) {
    return null;
  }

  const handleClick = async (option: QuickOption) => {
    setPending(option.apiRole);
    setError(null);
    try {
      const signedIn = await loginAsDemo(option.apiRole);
      const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      router.push(next ?? getRedirectPathForRole(signedIn.role));
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : NETWORK_ERROR_MESSAGE);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="my-6 p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-[#F4F8FD] dark:bg-[#0D1C34] shadow-xs transition-all">
      {/* Header with Dev Indicator */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-md bg-[#0866D9]/10 text-[#0866D9] dark:text-[#388BFD]">
            <Terminal className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-[#0B1D49] dark:text-white uppercase tracking-wider">
            Demo Quick Login
          </span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60">
          TÀI KHOẢN DEMO
        </span>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3.5 leading-relaxed">
        Chọn vai trò để đăng nhập vào tài khoản demo đã seed (chỉ bật ở môi trường phát triển):
      </p>

      {error && (
        <div className="mb-3 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-[11px] text-red-600 dark:text-red-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Quick Login Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {OPTIONS.map((option) => {
          const active = isAuthenticated && role === option.uiRole;
          const Icon = option.icon;
          const email = demoEmails[option.apiRole];
          return (
            <button
              key={option.apiRole}
              type="button"
              onClick={() => handleClick(option)}
              disabled={pending !== null || !email}
              className={`flex items-center justify-between p-3 rounded-xl border transition-all text-left group cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                active
                  ? `${option.activeClass} shadow-sm ring-2 ring-blue-400/40`
                  : "bg-white dark:bg-[#122442] hover:bg-slate-50 dark:hover:bg-[#172D52] border-slate-200 dark:border-slate-700 text-[#0B1D49] dark:text-white shadow-2xs hover:border-[#0866D9]/50"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? "bg-white/20 text-white" : option.iconClass
                  }`}
                >
                  {pending === option.apiRole ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold truncate">{option.label}</span>
                  <span
                    className={`text-[10px] truncate ${
                      active ? "text-blue-200" : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {email ?? "—"}
                  </span>
                </div>
              </div>
              <ArrowRight
                className={`w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                  active ? "text-white" : "text-slate-400"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Active Session Status */}
      {isAuthenticated && user && role && (
        <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              Đang đăng nhập: <strong>{user.name}</strong> ({role})
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(getRedirectPathForRole(role))}
            className="text-[#0866D9] dark:text-[#388BFD] font-semibold hover:underline"
          >
            Vào bảng điều khiển →
          </button>
        </div>
      )}
    </div>
  );
}
