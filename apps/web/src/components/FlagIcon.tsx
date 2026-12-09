import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface FlagIconProps {
  /** "vi" = Vietnam, "en" = United Kingdom. */
  code: "vi" | "en";
  className?: string;
}

/**
 * Round flag drawn as inline SVG. Flag emoji are not rendered on Windows (they show as the
 * letters "VN"/"GB"), so the language switcher uses these instead.
 */
export function FlagIcon({ code, className }: FlagIconProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const base = cn("inline-block shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 w-4 h-4", className);

  if (code === "vi") {
    return (
      <svg viewBox="0 0 30 30" className={base} aria-hidden="true">
        <rect width="30" height="30" fill="#DA251D" />
        <polygon
          fill="#FFCD00"
          points="15,6.8 16.84,12.47 22.8,12.47 17.98,15.97 19.82,21.63 15,18.13 10.18,21.63 12.02,15.97 7.2,12.47 13.16,12.47"
        />
      </svg>
    );
  }

  // Union Jack (60×30), cropped to its centre square so it fills the circle.
  const diagonals = `flag-${id}-diag`;
  return (
    <svg viewBox="15 0 30 30" className={base} aria-hidden="true">
      <clipPath id={diagonals}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${diagonals})`} stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}
