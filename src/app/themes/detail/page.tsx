"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useThemeStore } from "@/lib/theme-store";
import { selectThemeById } from "@/lib/themes";
import { ThemeTimeline } from "@/components/theme-timeline";

export default function ThemeDetailPage() {
  return (
    <Suspense fallback={<PageMessage message="読み込み中..." />}>
      <ThemeDetailContent />
    </Suspense>
  );
}

function ThemeDetailContent() {
  const themeId = useSearchParams().get("id");
  const { themes, members } = useThemeStore();
  const theme = themeId ? selectThemeById(themes, themeId) : undefined;
  if (!theme) {
    return <PageMessage message="指定されたタスクが見つかりません" />;
  }

  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm font-medium text-zinc-500">
            ← トップへ戻る
          </Link>
          <Link
            href={`/themes/edit?id=${encodeURIComponent(theme.id)}`}
            className="rounded-full border border-zinc-300 bg-white px-4 py-1.5 text-sm font-semibold text-zinc-700 active:bg-zinc-100"
          >
            編集
          </Link>
        </div>

        <h1 className="text-xl font-bold text-zinc-900">{theme.title}</h1>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-zinc-500">関係者</h2>
          {theme.participantUids.length === 0 ? (
            <p className="text-sm text-zinc-500">未設定</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {theme.participantUids.map((uid) => {
                const member = members.find((item) => item.uid === uid);
                return (
                  <span
                    key={uid}
                    className="max-w-full break-words rounded-full bg-zinc-200 px-3 py-1 text-sm text-zinc-700"
                  >
                    {member?.name ?? "グループの職員"}
                  </span>
                );
              })}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-zinc-500">現在の状況</h2>
          <p className="text-base text-zinc-900">{theme.currentStatus}</p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-zinc-500">次にすること</h2>
          <p className="text-base text-zinc-900">{theme.nextAction}</p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-zinc-500">期限</h2>
          <p className="text-base text-zinc-900">{theme.dueDate ?? "設定なし"}</p>
        </section>

        <section className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-zinc-500">次回確認日</h2>
          <p className="text-base text-zinc-900">
            {theme.nextCheckDate ?? "設定なし"}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-zinc-500">状態</h2>
          <div className="flex flex-col gap-2">
            <StatusRow label="今取り組んでいる" value={theme.isActive} />
            <StatusRow label="継続して確認する" value={theme.isContinuing} />
            <StatusRow label="終了した" value={theme.isDone} />
          </div>
        </section>

        <ThemeTimeline key={theme.id} themeId={theme.id} />
      </main>
    </div>
  );
}

function PageMessage({ message }: { message: string }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-10">
      <p className="text-sm text-zinc-500">{message}</p>
      <Link href="/" className="text-sm font-medium text-zinc-600 underline">
        トップへ戻る
      </Link>
    </main>
  );
}

function StatusRow({ label, value }: { label: string; value: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <span className="text-sm text-zinc-700">{label}</span>
      <span
        className={`text-sm font-semibold ${
          value ? "text-zinc-900" : "text-zinc-400"
        }`}
      >
        {value ? "ON" : "OFF"}
      </span>
    </div>
  );
}
