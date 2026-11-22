"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ChatPanelResizeHandleProps {
  side: "left" | "right";
  isDragging: boolean;
  currentWidth: number;
  minWidth: number;
  maxWidth: number;
  defaultWidth: number;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onDoubleClick: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  label: string;
  className?: string;
}

export function ChatPanelResizeHandle({
  side,
  isDragging,
  currentWidth,
  minWidth,
  maxWidth,
  defaultWidth,
  onPointerDown,
  onDoubleClick,
  onKeyDown,
  label,
  className,
}: ChatPanelResizeHandleProps) {
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(currentWidth)}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuetext={`${Math.round(currentWidth)} pixel`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      title={`${label}. Kéo sang trái/phải để thay đổi kích thước. Nhấp đúp để đặt lại mặc định (${defaultWidth}px).`}
      className={cn(
        // Base geometry: 6px visual bar with a generous 22px grab target
        "relative z-20 flex w-1.5 shrink-0 cursor-col-resize select-none items-center justify-center transition-colors group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] focus-visible:ring-offset-1",
        // Extended hit zone for effortless grabbing
        "before:absolute before:inset-y-0 before:-left-2 before:-right-2 before:content-[''] before:z-10",
        // Visual line background
        "bg-[#E3ECF8] dark:bg-[#1E3250]",
        // Hover & Active highlight
        "hover:bg-[#0866F5] dark:hover:bg-[#3B82F6]",
        isDragging && "bg-[#0866F5] dark:bg-[#3B82F6] ring-2 ring-[#0866F5]/40",
        className
      )}
    >
      {/* Central Grip Indicator Pill */}
      <div
        className={cn(
          "relative z-20 flex flex-col items-center justify-center gap-1 w-3.5 h-8 rounded-full transition-all duration-150",
          "bg-white/95 dark:bg-[#0A1730]/95 border border-[#CBD5E1] dark:border-[#334155] shadow-2xs",
          "group-hover:border-[#0866F5] group-hover:scale-110",
          isDragging && "border-[#0866F5] bg-[#0866F5] scale-110 shadow-md"
        )}
      >
        <span
          className={cn(
            "w-1 h-1 rounded-full transition-colors",
            isDragging ? "bg-white" : "bg-slate-400 dark:bg-slate-500 group-hover:bg-[#0866F5]"
          )}
        />
        <span
          className={cn(
            "w-1 h-1 rounded-full transition-colors",
            isDragging ? "bg-white" : "bg-slate-400 dark:bg-slate-500 group-hover:bg-[#0866F5]"
          )}
        />
        <span
          className={cn(
            "w-1 h-1 rounded-full transition-colors",
            isDragging ? "bg-white" : "bg-slate-400 dark:bg-slate-500 group-hover:bg-[#0866F5]"
          )}
        />
      </div>

      {/* Floating Width Tooltip while Dragging */}
      {isDragging && (
        <div
          className={cn(
            "absolute top-5 z-50 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold shadow-lg pointer-events-none whitespace-nowrap animate-in fade-in duration-150",
            "bg-[#07164F] text-white border border-blue-400/40",
            side === "left" ? "left-3" : "right-3"
          )}
        >
          {Math.round(currentWidth)} px
        </div>
      )}
    </div>
  );
}
