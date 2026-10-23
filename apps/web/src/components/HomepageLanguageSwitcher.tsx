"use client";

import React from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useHomeI18n } from "@/i18n/HomepageI18nProvider";
import { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";

interface HomepageLanguageSwitcherProps {
  className?: string;
  variant?: "topbar" | "mobile";
}

const LANGUAGES: Array<{
  code: Locale;
  shortLabel: string;
  fullLabel: string;
  flagEmoji: string;
}> = [
  {
    code: "vi",
    shortLabel: "VI",
    fullLabel: "Tiếng Việt",
    flagEmoji: "🇻🇳",
  },
  {
    code: "en",
    shortLabel: "EN",
    fullLabel: "English",
    flagEmoji: "🇬🇧",
  },
];

export function HomepageLanguageSwitcher({
  className,
  variant = "topbar",
}: HomepageLanguageSwitcherProps) {
  const { locale, setLocale, isHome } = useHomeI18n();

  const currentLang = LANGUAGES.find((l) => l.code === locale) ?? LANGUAGES[0];

  // If outside homepage, display static Vietnamese indicator per requirement
  if (!isHome) {
    if (variant === "mobile") {
      return (
        <div className="flex items-center justify-between py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300">
          <span className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-slate-500" />
            <span>Ngôn ngữ</span>
          </span>
          <span className="text-xs font-bold text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-700 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-600">
            🇻🇳 Tiếng Việt (VI)
          </span>
        </div>
      );
    }

    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-semibold text-white/90 opacity-90 select-none",
          className
        )}
        title="Ngôn ngữ: Tiếng Việt"
      >
        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-600 text-yellow-300 text-[10px] font-bold">
          ★
        </span>
        <span>VI</span>
      </div>
    );
  }

  if (variant === "mobile") {
    return (
      <div className={cn("space-y-2", className)}>
        <div className="flex items-center justify-between py-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5" />
            <span>{locale === "en" ? "Language" : "Ngôn ngữ"}</span>
          </span>
          <span className="text-[10px] font-semibold text-slate-400">
            {locale === "en" ? "Homepage Only" : "Dành riêng Trang chủ"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {LANGUAGES.map((lang) => {
            const isActive = locale === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLocale(lang.code)}
                className={cn(
                  "flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all border",
                  isActive
                    ? "bg-school-navy dark:bg-epu-orange text-white border-transparent shadow-sm"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80"
                )}
                aria-pressed={isActive}
              >
                <span className="flex items-center gap-1.5">
                  <span className="text-sm">{lang.flagEmoji}</span>
                  <span>{lang.fullLabel}</span>
                </span>
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Desktop Topbar Variant
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-1 rounded hover:bg-white/10 transition-colors cursor-pointer text-xs font-semibold text-white outline-none focus-visible:ring-1 focus-visible:ring-white/50",
          className
        )}
        aria-label={locale === "en" ? "Select language" : "Chọn ngôn ngữ"}
        title={locale === "en" ? "Language: English" : "Ngôn ngữ: Tiếng Việt"}
      >
        {currentLang.code === "vi" ? (
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-600 text-yellow-300 text-[10px] font-bold">
            ★
          </span>
        ) : (
          <span className="text-sm leading-none">🇬🇧</span>
        )}
        <span className="font-bold tracking-wide">{currentLang.shortLabel}</span>
        <ChevronDown className="h-3 w-3 opacity-70 transition-transform duration-200" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 rounded-xl shadow-xl z-50 text-slate-900 dark:text-slate-100"
      >
        <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 mb-1">
          {locale === "en" ? "Select Language" : "Chọn ngôn ngữ"}
        </div>
        {LANGUAGES.map((lang) => {
          const isSelected = locale === lang.code;
          return (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => setLocale(lang.code)}
              className={cn(
                "flex items-center justify-between px-2.5 py-2 text-xs font-medium rounded-lg cursor-pointer transition-colors",
                isSelected
                  ? "bg-slate-100 dark:bg-slate-800 font-bold text-school-navy dark:text-amber-400"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              )}
            >
              <span className="flex items-center gap-2">
                <span className="text-base leading-none">{lang.flagEmoji}</span>
                <span>{lang.fullLabel}</span>
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500">
                  ({lang.shortLabel})
                </span>
              </span>
              {isSelected && (
                <Check className="h-3.5 w-3.5 text-school-navy dark:text-amber-400" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
