"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clock, RotateCcw } from "lucide-react";
import { UserActivity } from "@/types/user";

interface UserActivityTimelineProps {
  userId: string;
  /** Changes whenever the account was modified, so the history is fetched again. */
  refreshKey: unknown;
  loadActivities: (userId: string) => Promise<UserActivity[]>;
}

/** Activity history of one account (GET /admin/users/{id}/activities), newest first. */
export function UserActivityTimeline({
  userId,
  refreshKey,
  loadActivities,
}: UserActivityTimelineProps) {
  const [activities, setActivities] = useState<UserActivity[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      setError(null);
      try {
        const entries = await loadActivities(userId);
        if (isCurrent()) setActivities(entries);
      } catch (err) {
        if (isCurrent()) {
          setActivities(null);
          setError(err instanceof Error ? err.message : "Không tải được nhật ký hoạt động.");
        }
      }
    },
    [loadActivities, userId]
  );

  useEffect(() => {
    let current = true;
    setActivities(null);
    load(() => current);
    return () => {
      current = false;
    };
  }, [load, refreshKey]);

  if (error) {
    return (
      <div className="py-8 text-center" role="alert">
        <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-400/70" />
        <p className="text-[#07164F] dark:text-white font-medium">{error}</p>
        <button
          type="button"
          onClick={() => load()}
          className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0866F5] hover:underline"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Thử lại
        </button>
      </div>
    );
  }

  if (activities === null) {
    return (
      <div className="space-y-3.5" aria-busy="true" aria-label="Đang tải nhật ký hoạt động">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-2.5 w-1/2 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="py-8 text-center text-slate-400">
        <Clock className="w-8 h-8 mx-auto mb-2 text-slate-300" />
        <span>Chưa có nhật ký ghi nhận</span>
      </div>
    );
  }

  return (
    <ol className="relative pl-4 space-y-3.5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E3ECF8] dark:before:bg-[#1E3048]">
      {activities.map((act) => (
        <li key={act.id} className="relative">
          <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-[#0866F5] ring-4 ring-white dark:ring-[#0B1930]" />
          <div className="font-medium text-[#07164F] dark:text-white leading-snug">
            {act.action}
          </div>
          <div className="text-[10px] text-[#667DAA] dark:text-[#9CB1D3] mt-0.5 flex items-center gap-1.5">
            <span>{act.timestamp}</span>
            <span aria-hidden="true">•</span>
            <span>{act.actor}</span>
          </div>
          {act.details && (
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 p-1.5 rounded border border-slate-200/60 dark:border-slate-800 break-words">
              {act.details}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
