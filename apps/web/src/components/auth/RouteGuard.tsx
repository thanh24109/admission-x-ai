"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { getRedirectPathForRole, useAuth } from "@/lib/authContext";
import type { AppRole } from "@/types/auth";

interface RouteGuardProps {
  /** One role, or any of several (e.g. the staff area admits every role in STAFF_AREA_ROLES). */
  requiredRole?: AppRole | readonly AppRole[];
  children: React.ReactNode;
}

function isPermitted(role: AppRole | null, required: RouteGuardProps["requiredRole"]): boolean {
  if (!required) return true;
  if (role === null) return false;
  return typeof required === "string" ? role === required : required.includes(role);
}

/**
 * Client-side route protection based on the backend session (AuthProvider).
 * This is a UX guard: the API enforces the same rules on every request (app/api/deps.py).
 */
export function RouteGuard({ requiredRole, children }: RouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { role, isAuthenticated, isLoading } = useAuth();

  const allowed = isAuthenticated && isPermitted(role, requiredRole);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    if (role && !isPermitted(role, requiredRole)) {
      router.replace(getRedirectPathForRole(role));
    }
  }, [isLoading, isAuthenticated, role, requiredRole, router, pathname]);

  // Prevent hydration flash or content leak while restoring session or redirecting
  if (isLoading || !allowed) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <div className="relative w-12 h-12 mb-4 animate-pulse">
          <Image
            src="/asset/logo-dark.svg"
            alt="EPU Logo"
            width={48}
            height={48}
            className="object-contain block dark:hidden"
            priority
          />
          <Image
            src="/asset/logo-light.svg"
            alt="EPU Logo"
            width={48}
            height={48}
            className="object-contain hidden dark:block"
            priority
          />
        </div>
        <div className="flex items-center gap-2 text-sm text-[#0866D9] font-medium">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Đang xác thực thông tin...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
