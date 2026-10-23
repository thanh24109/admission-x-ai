"use client";

import React from "react";
import Link from "next/link";
import { Search, FileText, Bell, GraduationCap, Building, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/store/useAppStore";
import { SPOTLIGHT_NEWS } from "@/data/news";
import { GENERAL_ANNOUNCEMENTS, ADMISSION_ANNOUNCEMENTS } from "@/data/announcements";
import { FACULTIES_DATA } from "@/data/faculties";
import { TRAINING_PROGRAMS } from "@/data/training";
import { useHomeI18n } from "@/i18n/HomepageI18nProvider";

export default function SearchModal() {
  const { isSearchOpen, closeSearch, searchQuery, setSearchQuery } = useAppStore();
  const { t, locale } = useHomeI18n();

  const q = searchQuery.toLowerCase().trim();

  const newsResults = q
    ? SPOTLIGHT_NEWS.filter((n) => n.title.toLowerCase().includes(q))
    : [];

  const announcementResults = q
    ? [...GENERAL_ANNOUNCEMENTS, ...ADMISSION_ANNOUNCEMENTS].filter((a) =>
        a.title.toLowerCase().includes(q)
      )
    : [];

  const facultyResults = q
    ? FACULTIES_DATA.filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q)
      )
    : [];

  const trainingResults = q
    ? TRAINING_PROGRAMS.filter((t) => t.name.toLowerCase().includes(q))
    : [];

  const totalResults =
    newsResults.length +
    announcementResults.length +
    facultyResults.length +
    trainingResults.length;

  return (
    <Dialog open={isSearchOpen} onOpenChange={(open) => !open && closeSearch()}>
      <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100">
        <DialogHeader className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <Search className="h-5 w-5 text-epu-orange shrink-0" />
            <DialogTitle className="text-base font-bold text-school-navy dark:text-slate-100 flex items-center gap-2">
              <span>{t("Search", "title")}</span>
              <Badge variant="secondary" className="text-[10px] uppercase font-bold py-0.5 px-2">
                {t("Search", "liveSearchBadge")}
              </Badge>
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Search Input Box */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
            <Input
              type="text"
              placeholder={t("Search", "placeholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 text-base bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:ring-school-navy dark:focus-visible:ring-epu-orange rounded-xl"
              autoFocus
            />
          </div>
          {locale === "en" && (
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 italic px-1">
              {t("Search", "contentHint")}
            </div>
          )}
        </div>

        {/* Results Container */}
        <div className="max-h-[460px] overflow-y-auto p-4 space-y-4">
          {!q ? (
            <div className="text-center py-10 space-y-3">
              <div className="inline-flex p-3 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500">
                <Sparkles className="h-6 w-6 text-epu-orange" />
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t("Search", "initialHint")}
              </p>
            </div>
          ) : totalResults === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">
              {locale === "en" ? (
                <>No results found matching keyword &ldquo;{searchQuery}&rdquo;.</>
              ) : (
                <>Không tìm thấy kết quả nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.</>
              )}
            </div>
          ) : (
            <AnimatePresence>
              <div className="space-y-4">
                {/* Khoa đào tạo */}
                {facultyResults.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="default" className="text-[10px]">
                        {t("Search", "facultiesBadge")} ({facultyResults.length})
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {facultyResults.map((f) => (
                        <a
                          key={f.name}
                          href={f.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={closeSearch}
                          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                        >
                          <Building className="h-4 w-4 text-epu-orange shrink-0" />
                          <span className="text-sm font-semibold text-school-navy dark:text-slate-200">
                            {f.name}
                          </span>
                        </a>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Bậc đào tạo */}
                {trainingResults.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[10px]">
                        {t("Search", "trainingBadge")} ({trainingResults.length})
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {trainingResults.map((t) => (
                        <Link
                          key={t.name}
                          href={t.href}
                          onClick={closeSearch}
                          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                        >
                          <GraduationCap className="h-4 w-4 text-epu-orange shrink-0" />
                          <span className="text-sm font-semibold text-school-navy dark:text-slate-200">
                            {t.name}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Tin tức */}
                {newsResults.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        {t("Search", "newsBadge")} ({newsResults.length})
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {newsResults.map((n) => (
                        <Link
                          key={n.id}
                          href={n.link}
                          onClick={closeSearch}
                          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors text-sm text-slate-800 dark:text-slate-200"
                        >
                          <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          <span className="line-clamp-1">{n.title}</span>
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Thông báo */}
                {announcementResults.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        {t("Search", "announcementsBadge")} ({announcementResults.length})
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {announcementResults.map((a) => (
                        <Link
                          key={a.id}
                          href={a.postLink || a.link}
                          onClick={closeSearch}
                          className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors text-sm text-slate-800 dark:text-slate-200"
                        >
                          <Bell className="h-4 w-4 text-slate-400 shrink-0" />
                          <span className="line-clamp-1">{a.title}</span>
                        </Link>
                      ))}
                    </div>
                  </motion.div>
                )}
              </div>
            </AnimatePresence>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
