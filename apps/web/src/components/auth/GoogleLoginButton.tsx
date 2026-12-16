"use client";

import React, { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth";
import { renderGoogleButton } from "@/lib/googleIdentity";

interface GoogleLoginButtonProps {
  /** Receives Google's ID token, to exchange for a session. */
  onCredential: (credential: string) => void;
  /** Called with the reason when the button is pressed but Google login cannot be used. */
  onUnavailable: (message: string) => void;
  isLoading: boolean;
}

type ButtonState = "loading" | "ready" | "disabled" | "failed";

const MESSAGES: Record<Exclude<ButtonState, "ready">, string> = {
  loading: "Nút đăng nhập Google đang tải. Bạn thử lại sau giây lát.",
  disabled: "Đăng nhập bằng Google chưa được cấu hình.",
  failed: "Không tải được nút đăng nhập Google. Kiểm tra kết nối mạng hoặc trình chặn quảng cáo.",
};

/**
 * "Sign in with Google" for students; the client id comes from the API (GOOGLE_CLIENT_ID).
 *
 * Google only returns an ID token from the button it draws itself (an iframe that cannot be
 * styled), so that button lies invisibly on top of ours and receives the clicks.
 */
export function GoogleLoginButton({
  onCredential,
  onUnavailable,
  isLoading,
}: GoogleLoginButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [state, setState] = useState<ButtonState>("loading");

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const clientId = await authClient.getGoogleClientId();
      if (cancelled || !containerRef.current) return;
      if (!clientId) {
        setState("disabled");
        return;
      }
      try {
        await renderGoogleButton(containerRef.current, clientId, (credential) =>
          callbackRef.current(credential)
        );
        if (!cancelled) setState("ready");
      } catch {
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isReady = state === "ready";

  return (
    <div className="group relative h-11 rounded-xl focus-within:ring-2 focus-within:ring-[#0866D9]">
      <button
        type="button"
        aria-hidden={isReady}
        tabIndex={isReady ? -1 : undefined}
        onClick={() => {
          if (state !== "ready") onUnavailable(MESSAGES[state]);
        }}
        className="w-full flex items-center justify-center gap-2.5 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors shadow-2xs"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>

        <span>Google</span>
      </button>
      <div
        ref={containerRef}
        className={`absolute inset-0 flex items-center justify-center overflow-hidden rounded-xl opacity-[0.01] [&>div]:scale-y-110 ${
          isReady && !isLoading ? "" : "pointer-events-none"
        }`}
      />
    </div>
  );
}
