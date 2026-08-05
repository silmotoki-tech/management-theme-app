"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ThemeForm, type ThemeFormInputValues } from "@/components/theme-form";
import { toJapaneseFirestoreError } from "@/lib/firestore-themes";
import { useThemeStore } from "@/lib/theme-store";
import { selectThemeById } from "@/lib/themes";

export default function EditThemePage() {
  return (
    <Suspense fallback={<PageMessage message="読み込み中..." />}>
      <EditThemeContent />
    </Suspense>
  );
}

function EditThemeContent() {
  const themeId = useSearchParams().get("id");
  const router = useRouter();
  const { themes, members, updateTheme } = useThemeStore();
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const theme = themeId ? selectThemeById(themes, themeId) : undefined;
  if (!theme) {
    return <PageMessage message="指定されたタスクが見つかりません" />;
  }

  const initialValues: ThemeFormInputValues = {
    title: theme.title,
    currentStatus: theme.currentStatus,
    nextAction: theme.nextAction,
    dueDate: theme.dueDate ?? "",
    nextCheckDate: theme.nextCheckDate ?? "",
    isActive: theme.isActive,
    isContinuing: theme.isContinuing,
    isDone: theme.isDone,
    participantUids: theme.participantUids,
  };

  const handleSubmit = async (values: ThemeFormInputValues) => {
    if (submitting) return;

    setSubmitting(true);
    setSaveError(null);

    try {
      await updateTheme(theme.id, {
        title: values.title,
        currentStatus: values.currentStatus,
        nextAction: values.nextAction,
        dueDate: values.dueDate === "" ? null : values.dueDate,
        nextCheckDate: values.nextCheckDate === "" ? null : values.nextCheckDate,
        isActive: values.isActive,
        isContinuing: values.isContinuing,
        isDone: values.isDone,
        participantUids: values.participantUids,
      });

      router.push(`/themes/detail?id=${encodeURIComponent(theme.id)}`);
    } catch (error: unknown) {
      setSaveError(toJapaneseFirestoreError(error, "write"));
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col bg-stone-50">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10">
        <Link
          href={`/themes/detail?id=${encodeURIComponent(theme.id)}`}
          className="text-sm font-medium text-zinc-500"
        >
          ← 詳細へ戻る
        </Link>
        <h1 className="text-xl font-bold text-zinc-900">タスクを編集</h1>

        <ThemeForm
          initialValues={initialValues}
          showDoneToggle
          submitLabel="保存"
          submitting={submitting}
          onSubmit={handleSubmit}
          members={members}
        />

        {saveError && <p className="text-sm text-red-500">{saveError}</p>}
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
