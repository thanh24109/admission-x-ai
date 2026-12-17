"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Home, ChevronDown, Menu, X, Sparkles, LogIn } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { getLocalizedNavItems, getLocalizedTopbarLinks, NavItem } from "@/data/navigation";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HomepageLanguageSwitcher } from "@/components/HomepageLanguageSwitcher";
import { useHomeI18n } from "@/i18n/HomepageI18nProvider";
import { cn } from "@/lib/utils";

export default function Header() {
  const { openSearch, isMobileMenuOpen, toggleMobileMenu, closeMobileMenu } =
    useAppStore();
  const { locale, t } = useHomeI18n();

  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const navItems = useMemo(() => getLocalizedNavItems(locale), [locale]);
  const topbarLinks = useMemo(() => getLocalizedTopbarLinks(locale), [locale]);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setIsScrolled(window.scrollY > 20);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const toggleDropdown = (id: string) => {
    setActiveDropdown(activeDropdown === id ? null : id);
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-300",
        isScrolled ? "shadow-md" : ""
      )}
    >
      {/* 1. TOPBAR - Utility bar */}
      <div
        className={cn(
          "bg-school-navy dark:bg-slate-950 text-white text-xs border-b border-white/10 dark:border-slate-800 transition-all duration-300 overflow-hidden",
          isScrolled
            ? "max-h-0 opacity-0 py-0 border-transparent pointer-events-none"
            : "max-h-12 opacity-100 py-1"
        )}
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center h-10">
          {/* Left: 60 Năm EPU Gold Badge with motion */}
          <Link href="/post/60-nam-xay-dung-va-phat-trien">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-900 to-amber-950 border border-amber-500/60 text-amber-300 font-bold text-[11px] px-2.5 py-1 rounded-full uppercase tracking-wider hover:shadow-lg hover:shadow-amber-500/20 transition-all cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-pulse" />
              <span>{t("Header", "badgeAnniversary")}</span>
            </motion.div>
          </Link>

          {/* Right: Portal Links + Search Trigger + Language + Theme */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <div className="hidden md:flex items-center gap-4">
              {topbarLinks.map((link) =>
                link.href.startsWith("/") ? (
                  <Link
                    key={link.id || link.name}
                    href={link.href}
                    className="text-white/85 text-xs hover:text-white transition-colors"
                  >
                    {link.name}
                  </Link>
                ) : (
                  <a
                    key={link.id || link.name}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/85 text-xs hover:text-white transition-colors"
                  >
                    {link.name}
                  </a>
                )
              )}
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 px-3 py-1 text-amber-300 font-semibold text-xs hover:bg-amber-300 hover:text-slate-900 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                {t("Header", "login")}
              </Link>
            </div>

            <Separator orientation="vertical" className="hidden md:block h-3.5 bg-white/20 dark:bg-slate-700" />

            {/* Quick Search Button wired to Zustand Store */}
            <Button
              variant="ghost"
              size="sm"
              onClick={openSearch}
              className="h-8 px-2.5 text-white/90 hover:text-white hover:bg-white/10 gap-1.5 text-xs font-medium"
              aria-label={t("Header", "quickSearchAria")}
              title={t("Header", "quickSearchTitle")}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("Header", "quickSearch")}</span>
            </Button>

            {/* Language Switcher Dropdown */}
            <HomepageLanguageSwitcher variant="topbar" />

            {/* Topbar Theme Toggle */}
            <ThemeToggle
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-white/90 hover:text-white hover:bg-white/10"
            />
          </div>
        </div>
      </div>

      {/* 2. MAIN NAVBAR */}
      <div
        className={cn(
          "transition-all duration-300 border-b border-slate-200/80 dark:border-slate-800",
          isScrolled
            ? "bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-md"
            : "bg-white dark:bg-slate-900 shadow-sm"
        )}
      >
        <div
          className={cn(
            "container mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between transition-all duration-300",
            isScrolled ? "h-[70px]" : "h-[84px]"
          )}
        >
          {/* Logo & University Name (Adaptive for Light / Dark Mode) */}
          <Link href="/" className="flex items-center gap-3 group">
            <motion.div whileHover={{ scale: 1.02 }} className="flex items-center gap-3">
              {/* Light Mode Logo */}
              <Image
                src="/asset/logo-dark.svg"
                alt="Logo Đại học Điện lực"
                width={160}
                height={52}
                className={cn(
                  "w-auto object-contain transition-all duration-300 dark:hidden",
                  isScrolled ? "h-11" : "h-[50px]"
                )}
                priority
              />
              {/* Dark Mode Logo */}
              <Image
                src="/asset/logo-light.svg"
                alt="Logo Đại học Điện lực"
                width={160}
                height={52}
                className={cn(
                  "w-auto object-contain transition-all duration-300 hidden dark:block",
                  isScrolled ? "h-11" : "h-[50px]"
                )}
                priority
              />
              <div className="flex flex-col">
                <span className="font-extrabold text-sm sm:text-base md:text-lg text-school-navy dark:text-slate-100 tracking-tight leading-tight uppercase group-hover:text-school-navy-light dark:group-hover:text-amber-300 transition-colors">
                  {t("Header", "universityName")}
                </span>
                <span className="font-bold text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 tracking-wider uppercase leading-tight">
                  {t("Header", "universitySubtitle")}
                </span>
              </div>
            </motion.div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-2">
            <nav className="flex items-center gap-1">
              {/* Home Icon Button */}
              <Button
                variant="default"
                size="icon"
                asChild
                className="rounded-full bg-school-navy dark:bg-slate-800 hover:bg-epu-orange text-white h-9 w-9 shadow-sm transition-transform duration-200 hover:scale-105"
              >
                <Link
                  href="/"
                  aria-label={t("Header", "homeAria")}
                  title={t("Header", "homeAria")}
                >
                  <Home className="h-4 w-4" />
                </Link>
              </Button>

              <Separator orientation="vertical" className="h-5 mx-1 bg-slate-200 dark:bg-slate-800" />

              {navItems
                .filter((item) => item.id !== "home" && item.name !== "Trang chủ")
                .map((item) => {
                  const itemKey = item.id || item.href || item.slug || item.name;
                  return (
                    <div
                      key={itemKey}
                      className="relative group"
                      onMouseEnter={() => setActiveDropdown(itemKey)}
                      onMouseLeave={() => setActiveDropdown(null)}
                    >
                      <Link
                        href={item.href || item.slug || "#"}
                        className="inline-flex items-center gap-1 px-3 py-2 text-sm font-semibold text-school-navy dark:text-slate-200 hover:text-epu-orange dark:hover:text-amber-400 hover:bg-slate-50/80 dark:hover:bg-slate-800/80 rounded-lg transition-colors"
                      >
                        <span>{item.name}</span>
                        {item.children && <ChevronDown className="h-3.5 w-3.5 opacity-60" />}
                      </Link>

                      {/* Dropdown Menu with Tailwind & Shadcn elevation */}
                      {item.children && (
                        <div className="absolute top-full left-0 min-w-[260px] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-800 py-2 opacity-0 invisible translate-y-2 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50">
                          {item.children.map((subItem) => {
                            const subKey = subItem.id || subItem.href || subItem.slug || subItem.name;
                            return (
                              <div key={subKey} className="relative group/sub">
                                <Link
                                  href={subItem.href || "#"}
                                  className="flex justify-between items-center px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-epu-orange dark:hover:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                  target={subItem.href?.startsWith("http") ? "_blank" : undefined}
                                  rel={subItem.href?.startsWith("http") ? "noopener noreferrer" : undefined}
                                >
                                  <span>{subItem.name}</span>
                                  {subItem.children && (
                                    <ChevronDown className="h-3.5 w-3.5 -rotate-90 opacity-40" />
                                  )}
                                </Link>

                                {/* Nested Sub-dropdown */}
                                {subItem.children && (
                                  <div className="absolute top-0 left-full min-w-[240px] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-100 dark:border-slate-800 py-2 opacity-0 invisible translate-x-2 group-hover/sub:opacity-100 group-hover/sub:visible group-hover/sub:translate-x-0 transition-all duration-200 z-50">
                                    {subItem.children.map((nested) => {
                                      const nestedKey = nested.id || nested.href || nested.slug || nested.name;
                                      return (
                                        <Link
                                          key={nestedKey}
                                          href={nested.href || "#"}
                                          className="block px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-epu-orange dark:hover:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                        >
                                          {nested.name}
                                        </Link>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </nav>
          </div>

          {/* Mobile Right Controls: Theme Toggle & Hamburger */}
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-full border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-school-navy dark:text-slate-200"
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleMobileMenu}
              aria-label={t("Header", "mobileMenuAria")}
              className="text-school-navy dark:text-slate-100"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>
      </div>

      {/* 3. MOBILE MENU DRAWER with AnimatePresence */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[999] bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={closeMobileMenu}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute top-0 right-0 bottom-0 w-[85%] max-w-[340px] bg-white dark:bg-slate-900 p-6 overflow-y-auto shadow-2xl border-l dark:border-slate-800"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6 border-b border-slate-100 dark:border-slate-800 pb-4">
                <Badge variant="default" className="text-xs uppercase font-bold tracking-wider">
                  {t("Header", "mobileMenuTitle")}
                </Badge>
                <Button variant="ghost" size="icon" onClick={closeMobileMenu}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Language switcher inside mobile drawer */}
              <div className="mb-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700">
                <HomepageLanguageSwitcher variant="mobile" />
              </div>

              {/* Theme switcher inside mobile drawer */}
              <div className="flex items-center justify-between py-2.5 px-3 mb-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300">
                <span>{t("Header", "appearance")}</span>
                <ThemeToggle variant="outline" size="sm" showLabel className="h-8 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800" />
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  href="/"
                  onClick={closeMobileMenu}
                  className="py-2.5 font-bold text-school-navy dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2"
                >
                  <Home className="h-4 w-4 text-epu-orange" />
                  <span>{t("Navigation", "home")}</span>
                </Link>

                <Link
                  href="/login"
                  onClick={closeMobileMenu}
                  className="py-2.5 font-bold text-amber-600 dark:text-amber-400 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2"
                >
                  <LogIn className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  <span>{t("Header", "login")}</span>
                </Link>

                {navItems
                  .filter((item) => item.id !== "home" && item.name !== "Trang chủ")
                  .map((item) => {
                    const itemKey = item.id || item.href || item.slug || item.name;
                    if (!item.children) {
                      return (
                        <Link
                          key={itemKey}
                          href={item.href || item.slug || "#"}
                          onClick={closeMobileMenu}
                          className="py-2.5 font-semibold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800"
                        >
                          {item.name}
                        </Link>
                      );
                    }
                    return (
                      <div key={itemKey} className="border-b border-slate-100 dark:border-slate-800">
                        <div
                          className="flex justify-between items-center py-2.5 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                          onClick={() => toggleDropdown(itemKey)}
                        >
                          <span>{item.name}</span>
                          {item.children && (
                            <ChevronDown
                              className={cn(
                                "h-4 w-4 transition-transform duration-200",
                                activeDropdown === itemKey ? "rotate-180" : ""
                              )}
                            />
                          )}
                        </div>
                        {item.children && activeDropdown === itemKey && (
                          <div className="pl-4 pb-2 space-y-1">
                            {item.children.map((sub) => {
                              const subKey = sub.id || sub.href || sub.slug || sub.name;
                              return (
                                <Link
                                  key={subKey}
                                  href={sub.href || "#"}
                                  onClick={closeMobileMenu}
                                  className="block py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-epu-orange dark:hover:text-amber-400"
                                >
                                  • {sub.name}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
