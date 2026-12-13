"use client";

import React, { useEffect, useState } from "react";

interface LiveThinkingIndicatorProps {
  currentQuestion?: string;
}

/** What the assistant is (roughly) doing while the answer is on its way. */
const PHASES = [
  "Đang suy nghĩ",
  "Đang tìm trong văn bản học vụ",
  "Đang đối chiếu quy định",
  "Đang soạn câu trả lời",
];

/**
 * ChatGPT-style waiting state: a single shimmering line whose wording moves on
 * every couple of seconds and stops at the last phase.
 */
export function LiveThinkingIndicator(_props: LiveThinkingIndicatorProps) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhase((prev) => (prev < PHASES.length - 1 ? prev + 1 : prev));
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-2.5 py-1 animate-in fade-in duration-300" role="status" aria-live="polite">
      <span className="relative flex h-2.5 w-2.5" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0866F5]/40" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#0866F5]" />
      </span>
      <span key={phase} className="animate-in fade-in slide-in-from-bottom-1 duration-300">
        <span
          className="bg-[linear-gradient(90deg,#94a3b8_0%,#94a3b8_40%,#0f172a_50%,#94a3b8_60%,#94a3b8_100%)] dark:bg-[linear-gradient(90deg,#64748b_0%,#64748b_40%,#f1f5f9_50%,#64748b_60%,#64748b_100%)] bg-[length:250%_100%] bg-clip-text text-[15px] font-medium text-transparent animate-text-shimmer"
        >
          {PHASES[phase]}…
        </span>
      </span>
    </div>
  );
}
