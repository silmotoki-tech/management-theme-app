"use client";

import { use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useThemeStore } from "@/lib/theme-store";
import { selectThemeById } from "@/lib/themes";
import { ThemeTimeline } from "@/components/theme-timeline";

export default function ThemeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { themes } = useThemeStore();
  const theme = selectThemeById(themes, id);

  if (!theme) {
    notFound();
  }

  return (
    <div className="flex flex-1 flex-col bg-zinc-50">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="text-sm font-medium text-zinc-500">
            ← トップへ戻る
          </Link>
          <Link
            href={`/themes/${theme.id}/edit`}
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
