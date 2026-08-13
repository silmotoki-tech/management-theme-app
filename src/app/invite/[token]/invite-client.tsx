"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth-store";
import {
  acceptInvite,
  fetchInvite,
  isValidInviteToken,
  toJapaneseInviteError,
  type Invite,
} from "@/lib/firestore-invites";

type InviteState =
  | { status: "loading" }
  | { status: "ready"; invite: Invite }
  | { status: "error"; message: string };

function subscribeToLocationChange(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function tokenFromPathname(): string {
  const match = window.location.pathname.match(/\/invite\/([^/]+)\/?$/);
  if (!match) return "";

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return "";
  }
}

/**
 * 静的ホストの404 fallbackではビルド時の雛形paramsになるため、
 * hydration後はブラウザに残っている実URLからトークンを取得する。
 */
function useInviteToken(fallbackToken: string): string {
  return useSyncExternalStore(
    subscribeToLocationChange,
    tokenFromPathname,
    () => fallbackToken
  );
}

export function InviteClient({ fallbackToken }: { fallbackToken: string }) {
  const token = useInviteToken(fallbackToken);
  const { user } = useAuth();
  const router = useRouter();
  const [inviteState, setInviteState] = useState<InviteState>({
    status: "loading",
  });
  const [accepting, setAccepting] = useState(false);
  const invalidToken = !isValidInviteToken(token);

  useEffect(() => {
    if (!user || invalidToken) return;

    let cancelled = false;
    fetchInvite(token)
      .then((invite) => {
        if (cancelled) return;
        if (!invite) {
          setInviteState({ status: "error", message: "招待が見つかりません" });
        } else if (invite.usedAt || invite.usedBy) {
          setInviteState({
            status: "error",
            message: "この招待URLはすでに使用されています",
          });
        } else if (invite.expiresAt.toMillis() <= Date.now()) {
          setInviteState({
            status: "error",
            message: "この招待URLの有効期限が切れています",
          });
        } else {
          setInviteState({ status: "ready", invite });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setInviteState({ status: "error", message: toJapaneseInviteError(error) });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [invalidToken, token, user]);

  const handleAccept = async () => {
    if (!user || inviteState.status !== "ready") return;
    setAccepting(true);
    try {
      await acceptInvite(token, user);
      router.replace("/");
    } catch (error) {
      setInviteState({ status: "error", message: toJapaneseInviteError(error) });
      setAccepting(false);
    }
  };

  const loginHref = `/login?next=${encodeURIComponent(`/invite/${token}`)}`;

  return (
    <div className="flex flex-1 flex-col bg-stone-50">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-10">
        <header className="space-y-2">
          <h1 className="text-xl font-bold text-zinc-900">グループへの招待</h1>
          <p className="text-sm leading-6 text-zinc-600">
            招待を受け取ったアカウントで参加してください。
          </p>
        </header>

        {!user ? (
          <Link
            href={loginHref}
            className="flex h-14 items-center justify-center rounded-full bg-zinc-900 text-base font-semibold text-white shadow-sm active:bg-zinc-700"
          >
            ログインして招待を確認
          </Link>
        ) : invalidToken ? (
          <div className="space-y-5">
            <p className="text-sm font-medium text-red-500">
              招待URLが正しくありません
            </p>
            <Link href="/" className="text-sm font-semibold text-zinc-700 underline">
              ホームへ戻る
            </Link>
          </div>
        ) : inviteState.status === "loading" ? (
          <p className="text-sm font-medium text-zinc-500">招待を確認中...</p>
        ) : inviteState.status === "error" ? (
          <div className="space-y-5">
            <p className="text-sm font-medium text-red-500">{inviteState.message}</p>
            <Link href="/" className="text-sm font-semibold text-zinc-700 underline">
              ホームへ戻る
            </Link>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleAccept}
            disabled={accepting}
            className="h-14 rounded-full bg-zinc-900 text-base font-semibold text-white shadow-sm active:bg-zinc-700 disabled:opacity-50"
          >
            {accepting ? "参加しています..." : "このグループに参加する"}
          </button>
        )}
      </main>
    </div>
  );
}
