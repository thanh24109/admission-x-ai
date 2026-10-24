"use client";

import React from "react";
import {
  Shield,
  Users,
  GraduationCap,
  UserRound,
  User,
  LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface RoleIconProps {
  iconType: "shield" | "users" | "graduation_cap" | "user_round" | "user" | string;
  colorClass?: "purple" | "blue" | "green" | "cyan" | "orange" | string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const colorMap = {
  purple: {
    bg: "bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 border-purple-200/60 dark:border-purple-800/40",
  },
  blue: {
    bg: "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 border-blue-200/60 dark:border-blue-800/40",
  },
  green: {
    bg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/40",
  },
  cyan: {
    bg: "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400 border-sky-200/60 dark:border-sky-800/40",
  },
  orange: {
    bg: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/40",
  },
};

export function RoleIcon({
  iconType,
  colorClass = "blue",
  size = "md",
  className,
}: RoleIconProps) {
  let IconComponent: LucideIcon = Shield;

  switch (iconType) {
    case "shield":
      IconComponent = Shield;
      break;
    case "users":
      IconComponent = Users;
      break;
    case "graduation_cap":
      IconComponent = GraduationCap;
      break;
    case "user_round":
      IconComponent = UserRound;
      break;
    case "user":
      IconComponent = User;
      break;
    default:
      IconComponent = Shield;
  }

  const sizeClasses = {
    sm: "w-8 h-8 rounded-lg",
    md: "w-10 h-10 rounded-xl",
    lg: "w-14 h-14 rounded-2xl",
  }[size];

  const iconSizes = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-7 h-7",
  }[size];

  const style =
    colorMap[colorClass as keyof typeof colorMap] || colorMap.blue;

  return (
    <div
      className={cn(
        "flex items-center justify-center shrink-0 border transition-colors",
        sizeClasses,
        style.bg,
        className
      )}
    >
      <IconComponent className={cn(iconSizes, "stroke-[1.8]")} />
    </div>
  );
}
