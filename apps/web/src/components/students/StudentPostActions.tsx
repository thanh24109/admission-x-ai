"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Share2 } from "lucide-react";

export function PostBackButton({ fallbackHref = "/sinhvien" }: { fallbackHref?: string }) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      className="group flex cursor-pointer items-center gap-1.5 text-[0.65rem] font-medium tracking-widest text-slate-500 dark:text-slate-400 uppercase transition-colors hover:text-school-navy dark:hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-school-navy/20 rounded-full"
    >
      <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
      <span>Quay lại</span>
    </button>
  );
}

export function PostShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (!url) return;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="group flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-school-navy dark:text-amber-400 transition-all duration-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-school-navy/20 focus-visible:outline-none active:scale-[0.98]"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="mt-0.5 text-xs leading-none text-emerald-600 dark:text-emerald-400">Đã sao chép</span>
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5" />
          <span className="mt-0.5 text-xs leading-none">Chia sẻ</span>
        </>
      )}
    </button>
  );
}
