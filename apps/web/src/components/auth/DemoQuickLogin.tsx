"use client";

import React, { useEffect, useId, useRef, useState } from "react";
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
  ChevronDown,
  UserRound,
  Users,
  Monitor,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { authClient, getRedirectPathForRole, NETWORK_ERROR_MESSAGE, safeNextPath } from "@/lib/auth";
import { toClientRole } from "@/lib/authRoles";
import type { DemoAccount } from "@/lib/apiClient";
import type { ApiRole, AppRole } from "@/types/auth";

interface RoleDisplay {
  label: string;
  icon: LucideIcon;
  iconClass: string;
}

/** How known roles look; a role the API adds later gets DEFAULT_DISPLAY and its code as label. */
const ROLE_DISPLAY: Record<string, RoleDisplay> = {
  ADMIN: {
    label: "Quản trị viên",
    icon: ShieldCheck,
    iconClass: "bg-blue-50 dark:bg-blue-950/50 text-[#0866D9] dark:text-[#388BFD]",
  },
  ACADEMIC_STAFF: {
    label: "Cán bộ học vụ",
    icon: BookOpen,
    iconClass: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400",
  },
  STUDENT_AFFAIRS: {
    label: "Công tác sinh viên",
    icon: Users,
    iconClass: "bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400",
  },
  IT_SUPPORT: {
    label: "Trung tâm CNTT",
    icon: Monitor,
    iconClass: "bg-cyan-50 dark:bg-cyan-950/50 text-cyan-600 dark:text-cyan-400",
  },
  STUDENT: {
    label: "Sinh viên",
    icon: GraduationCap,
    iconClass: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400",
  },
};

const DEFAULT_DISPLAY: Omit<RoleDisplay, "label"> = {
  icon: UserRound,
  iconClass: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
};

// Known roles first, in this order; any other role follows in the order the API sent it.
const ROLE_ORDER = ["ADMIN", "ACADEMIC_STAFF", "STUDENT_AFFAIRS", "IT_SUPPORT", "STUDENT"];

interface QuickOption {
  apiRole: string;
  uiRole: AppRole | null;
  email: string;
  label: string;
  icon: LucideIcon;
  iconClass: string;
}

function toOptions(accounts: DemoAccount[]): QuickOption[] {
  const rank = (role: string) => {
    const index = ROLE_ORDER.indexOf(role);
    return index === -1 ? ROLE_ORDER.length : index;
  };
  return [...accounts]
    .sort((a, b) => rank(a.role) - rank(b.role))
    .map((account) => {
      const display = ROLE_DISPLAY[account.role];
      return {
        apiRole: account.role,
        uiRole: toClientRole(account.role),
        email: account.email,
        label: display?.label ?? account.role,
        icon: display?.icon ?? DEFAULT_DISPLAY.icon,
        iconClass: display?.iconClass ?? DEFAULT_DISPLAY.iconClass,
      };
    });
}

/**
 * Demo quick login on /login: one-click REAL sign-in into the seeded dev accounts, picked from a
 * dropdown that lists every account the API offers (new demo roles appear without UI changes).
 *
 * Rendered only when the API offers demo accounts (APP_ENV=development and
 * DEMO_LOGIN_ENABLED=true); otherwise GET /auth/demo-accounts is 404 and nothing shows.
 * No password ever reaches the browser: POST /auth/demo-login only sends the role.
 */
export function DemoQuickLogin() {
  const router = useRouter();
  const { loginAsDemo, user, role, isAuthenticated } = useAuth();
  const listId = useId();

  const [options, setOptions] = useState<QuickOption[] | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    authClient.getDemoAccounts().then((accounts) => {
      if (cancelled || accounts.length === 0) return;
      setOptions(toOptions(accounts));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Close on a click outside the dropdown or on Escape (focus goes back to the trigger).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!options) {
    return null;
  }

  const current = isAuthenticated ? options.find((option) => option.uiRole === role) : undefined;

  const handleSelect = async (option: QuickOption) => {
    setPending(option.apiRole);
    setError(null);
    try {
      const signedIn = await loginAsDemo(option.apiRole as ApiRole);
      setOpen(false);
      const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      router.push(next ?? getRedirectPathForRole(signedIn.role));
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : NETWORK_ERROR_MESSAGE);
    } finally {
      setPending(null);
    }
  };

  const TriggerIcon = current?.icon ?? Users;

  return (
    <div className="my-6 p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-[#F4F8FD] dark:bg-[#0D1C34] shadow-xs">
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

      <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
        Chọn tài khoản demo đã seed để đăng nhập nhanh (chỉ bật ở môi trường phát triển):
      </p>

      {error && (
        <div
          role="alert"
          className="mb-3 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2 text-[11px] text-red-600 dark:text-red-400"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Dropdown */}
      <div ref={wrapperRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          disabled={pending !== null}
          aria-expanded={open}
          aria-controls={listId}
          className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border bg-white dark:bg-[#122442] text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866D9]/40 ${
            open
              ? "border-[#0866D9] dark:border-[#388BFD]"
              : "border-slate-200 dark:border-slate-700 hover:border-[#0866D9]/50"
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                current?.iconClass ?? DEFAULT_DISPLAY.iconClass
              }`}
            >
              {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <TriggerIcon className="w-4 h-4" />}
            </span>
            <span className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-[#0B1D49] dark:text-white truncate">
                {current ? current.label : "Chọn tài khoản demo"}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {current ? current.email : `${options.length} tài khoản theo vai trò`}
              </span>
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <ul
            id={listId}
            aria-label="Tài khoản demo"
            className="absolute left-0 right-0 top-full mt-2 z-30 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#122442] shadow-lg animate-in fade-in slide-in-from-top-1 duration-150"
          >
            {options.map((option) => {
              const Icon = option.icon;
              const active = current?.apiRole === option.apiRole;
              return (
                <li key={option.apiRole}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => handleSelect(option)}
                    disabled={pending !== null}
                    className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-[#172D52] group ${
                      active ? "bg-blue-50 dark:bg-blue-950/40" : "hover:bg-slate-50 dark:hover:bg-[#172D52]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${option.iconClass}`}>
                        {pending === option.apiRole ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Icon className="w-4 h-4" />
                        )}
                      </span>
                      <span className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-[#0B1D49] dark:text-white">{option.label}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{option.email}</span>
                      </span>
                    </span>
                    {active ? (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                        Đang dùng
                      </span>
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Active Session Status */}
      {isAuthenticated && user && role && (
        <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Đang đăng nhập: <strong>{user.name}</strong> ({role})
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(getRedirectPathForRole(role))}
            className="text-[#0866D9] dark:text-[#388BFD] font-semibold hover:underline shrink-0"
          >
            Vào bảng điều khiển →
          </button>
        </div>
      )}
    </div>
  );
}
