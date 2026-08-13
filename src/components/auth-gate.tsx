"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-store";

/** ログインなしでアクセスできるパス。GitHub PagesのbasePathも考慮する。 */
function isPublicPathname(pathname: string): boolean {
  const normalizedPathname =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  return (
    normalizedPathname === "/login" ||
    normalizedPathname.endsWith("/login") ||
    /\/invite\/[^/]+$/.test(normalizedPathname)
  );
}

/** 外部URLへの遷移を避け、アプリ内の絶対パスだけをログイン後遷移先にする。 */
function getLoginNextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/";
  return next;
}

/**
 * ログイン状態に応じて画面表示・遷移先を制御する。
 * 未ログイン時は保護ページを表示せずログイン画面へ、
 * ログイン済みの場合はログイン画面を表示せずトップへ遷移する。
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const publicPath = isPublicPathname(pathname);
  const isLoginPath =
    pathname.replace(/\/+$/, "") === "/login" ||
    pathname.replace(/\/+$/, "").endsWith("/login");

  useEffect(() => {
    if (loading) return;

    if (!user && !publicPath) {
      router.replace("/login");
    } else if (user && isLoginPath) {
      router.replace(getLoginNextPath());
    }
  }, [isLoginPath, loading, user, publicPath, router]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-stone-50">
        <p className="text-sm font-medium text-zinc-500">読み込み中...</p>
      </div>
    );
  }

  if (!user && !publicPath) {
    return null;
  }

  if (user && isLoginPath) {
    return null;
  }

  return <>{children}</>;
}
