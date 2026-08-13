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
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-10">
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

        <div className="flex flex-col gap-3">
          <h1 className="text-xl font-bold text-zinc-900">{theme.title}</h1>

          <div className="flex flex-wrap gap-2" aria-label="テーマの状態">
            <StatusIndicator label="今" value={theme.isActive} />
            <StatusIndicator label="継続" value={theme.isContinuing} />
            <StatusIndicator label="終了" value={theme.isDone} />
          </div>
        </div>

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

        <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-xs font-semibold text-zinc-500">現在の状況</h2>
            <p className="text-sm leading-relaxed text-zinc-900">
              {theme.currentStatus}
            </p>
          </div>

          <div className="flex flex-col gap-0.5">
            <h2 className="text-xs font-semibold text-zinc-500">次にすること</h2>
            <p className="text-sm leading-relaxed text-zinc-900">
              {theme.nextAction}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3">
            <div className="min-w-0">
              <h2 className="text-xs font-semibold text-zinc-500">期限</h2>
              <p className="mt-0.5 text-sm text-zinc-900">
                {theme.dueDate ?? "設定なし"}
              </p>
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-semibold text-zinc-500">
                次回確認日
              </h2>
              <p className="mt-0.5 text-sm text-zinc-900">
                {theme.nextCheckDate ?? "設定なし"}
              </p>
            </div>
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

function StatusIndicator({
  label,
  value,
}: {
  label: string;
  value: boolean;
}) {
  return (
    <span
      aria-label={`${label}: ${value ? "ON" : "OFF"}`}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold ${
        value
          ? "border-zinc-900 bg-zinc-900 text-white"
          : "border-zinc-300 bg-white text-zinc-500"
      }`}
    >
      <span aria-hidden="true">{value ? "■" : "□"}</span>
      {label}
    </span>
  );
}
