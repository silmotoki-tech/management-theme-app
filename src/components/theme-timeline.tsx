"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doc, getDoc } from "firebase/firestore";
import { useAuth } from "@/lib/auth-store";
import { firestoreDb } from "@/lib/firebase";
import {
  COMMENT_MAX_LENGTH,
  POST_TYPE_LABELS,
  POST_TYPES,
  createThemeComment,
  fetchThemeComments,
  type PostType,
} from "@/lib/firestore-comments";
import { fetchThemeHistory } from "@/lib/firestore-history";
import { toJapaneseFirestoreError } from "@/lib/firestore-themes";
import {
  buildTimelineItems,
  formatHistoryFieldLabel,
  formatHistoryValue,
  formatTimelineDate,
  type TimelineItem,
} from "@/lib/theme-timeline";

type ThemeTimelineProps = {
  themeId: string;
};

async function fetchCurrentUserName(uid: string): Promise<string | null> {
  const userSnap = await getDoc(doc(firestoreDb, "users", uid));
  if (!userSnap.exists()) return null;
  const name = userSnap.data().name;
  return typeof name === "string" && name !== "" ? name : null;
}

async function loadTimeline(
  themeId: string,
  currentUid: string | null
): Promise<{ items: TimelineItem[]; currentUserName: string | null }> {
  const [comments, historyEntries, currentUserName] = await Promise.all([
    fetchThemeComments(themeId),
    fetchThemeHistory(themeId),
    currentUid ? fetchCurrentUserName(currentUid) : Promise.resolve(null),
  ]);

  return {
    items: buildTimelineItems(
      comments,
      historyEntries,
      currentUid,
      currentUserName
    ),
    currentUserName,
  };
}

function CommentCard({ item }: { item: Extract<TimelineItem, { kind: "comment" }> }) {
  const { comment } = item;
  const postTypeClasses: Record<PostType, string> = {
    comment: "bg-zinc-100 text-zinc-600",
    decision: "bg-blue-50 text-blue-700",
    action: "bg-amber-50 text-amber-700",
    progress: "bg-emerald-50 text-emerald-700",
    evaluation: "bg-violet-50 text-violet-700",
  };

  return (
    <li className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${postTypeClasses[comment.postType]}`}
          >
            {POST_TYPE_LABELS[comment.postType]}
          </span>
          <span className="truncate text-sm font-semibold text-zinc-900">
            {comment.authorName || "不明なユーザー"}
          </span>
        </div>
        <span className="shrink-0 text-xs text-zinc-400">
          {formatTimelineDate(comment.createdAt)}
        </span>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm text-zinc-800">
        {comment.text}
      </p>
    </li>
  );
}

function HistoryCard({ item }: { item: Extract<TimelineItem, { kind: "history" }> }) {
  const { history, actorName } = item;

  return (
    <li className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-xs font-medium text-zinc-400">更新履歴</span>
          <span className="truncate text-sm font-semibold text-zinc-900">
            {actorName}
          </span>
        </div>
        <span className="shrink-0 text-xs text-zinc-400">
          {formatTimelineDate(history.changedAt)}
        </span>
      </div>

      {history.changes.length === 0 ? (
        <p className="text-sm text-zinc-500">変更内容はありません</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {history.changes.map((change, index) => (
            <li key={`${history.id}-${change.field}-${index}`}>
              <p className="text-sm font-semibold text-zinc-700">
                {formatHistoryFieldLabel(change.field)}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-500">
                「{formatHistoryValue(change.oldValue)}」
              </p>
              <p className="my-0.5 text-xs text-zinc-400">↓</p>
              <p className="whitespace-pre-wrap break-words text-sm text-zinc-800">
                「{formatHistoryValue(change.newValue)}」
              </p>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * コメントと変更履歴を同じ時系列で表示し、コメント投稿も行う。
 */
export function ThemeTimeline({ themeId }: ThemeTimelineProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [text, setText] = useState("");
  const [postType, setPostType] = useState<PostType>("comment");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadTimeline(themeId, user?.uid ?? null)
      .then(({ items: loadedItems }) => {
        if (cancelled) return;
        setItems(loadedItems);
        setLoadError(null);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setItems([]);
        setLoadError(toJapaneseFirestoreError(error, "read"));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [themeId, user?.uid, reloadKey]);

  const handleReload = () => {
    setLoading(true);
    setLoadError(null);
    setReloadKey((value) => value + 1);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || !user) return;

    const trimmed = text.trim();
    if (trimmed === "") {
      setSubmitError("コメントを入力してください");
      return;
    }
    if (trimmed.length > COMMENT_MAX_LENGTH) {
      setSubmitError(
        `コメントは${COMMENT_MAX_LENGTH}文字以内で入力してください`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      await createThemeComment(themeId, trimmed, user.uid, postType);
      const { items: loadedItems } = await loadTimeline(themeId, user.uid);
      setItems(loadedItems);
      setText("");
      setPostType("comment");
    } catch (error: unknown) {
      setSubmitError(toJapaneseFirestoreError(error, "write"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="flex flex-col gap-4 border-t border-zinc-200 pt-6">
      <h2 className="text-sm font-semibold text-zinc-500">コメント・更新履歴</h2>

      {loading ? (
        <p className="text-sm text-zinc-500">読み込み中...</p>
      ) : loadError ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-red-500">{loadError}</p>
          <button
            type="button"
            onClick={handleReload}
            className="self-start text-sm font-medium text-zinc-600 underline"
          >
            再読み込み
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-zinc-500">
          コメント・更新履歴はまだありません
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) =>
            item.kind === "comment" ? (
              <CommentCard key={item.id} item={item} />
            ) : (
              <HistoryCard key={item.id} item={item} />
            )
          )}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label htmlFor="comment-text" className="sr-only">
          コメント本文
        </label>
        <textarea
          id="comment-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          maxLength={COMMENT_MAX_LENGTH}
          placeholder="コメントを入力"
          disabled={submitting || !user}
          className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base text-zinc-900 disabled:opacity-50"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-zinc-500">
            <span>種類</span>
            <select
              value={postType}
              onChange={(event) => setPostType(event.target.value as PostType)}
              disabled={submitting || !user}
              className="h-9 rounded-lg border border-zinc-200 bg-white px-2 text-sm text-zinc-800 disabled:opacity-50"
            >
              {POST_TYPES.map((type) => (
                <option key={type} value={type}>
                  {POST_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
          <span className="text-xs text-zinc-400">
            {text.length}/{COMMENT_MAX_LENGTH}
          </span>
          <button
            type="submit"
            disabled={submitting || !user}
            className="h-11 rounded-full bg-zinc-900 px-6 text-sm font-semibold text-white shadow-sm active:bg-zinc-700 disabled:opacity-50"
          >
            {submitting ? "投稿中..." : "投稿"}
          </button>
        </div>
        {submitError && <p className="text-sm text-red-500">{submitError}</p>}
      </form>
    </section>
  );
}
