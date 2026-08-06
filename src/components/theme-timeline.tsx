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
  type ThemeComment,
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
): Promise<{
  items: TimelineItem[];
  comments: ThemeComment[];
  currentUserName: string | null;
}> {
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
    comments,
    currentUserName,
  };
}

function CommentCard({
  item,
  currentUid,
  replies,
  onReply,
}: {
  item: Extract<TimelineItem, { kind: "comment" }>;
  currentUid: string | null;
  replies: ThemeComment[];
  onReply: (comment: ThemeComment) => void;
}) {
  const { comment } = item;
  const isOwnComment = comment.authorUid === currentUid;
  const postTypeClasses: Record<PostType, string> = {
    comment: "bg-zinc-100 text-zinc-600",
    decision: "bg-blue-50 text-blue-700",
    action: "bg-amber-50 text-amber-700",
    progress: "bg-emerald-50 text-emerald-700",
    evaluation: "bg-violet-50 text-violet-700",
  };

  return (
    <li className="flex gap-3">
      <div
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
          isOwnComment
            ? "bg-sky-100 text-sky-700"
            : "bg-zinc-200 text-zinc-600"
        }`}
      >
        {(comment.authorName || "?").slice(0, 1)}
      </div>
      <div
        className={`min-w-0 flex-1 rounded-2xl rounded-tl-md border px-4 py-3 ${
          isOwnComment
            ? "border-sky-100 bg-sky-50/70"
            : "border-zinc-200 bg-white"
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-semibold text-zinc-900">
            {comment.authorName || "不明なユーザー"}
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${postTypeClasses[comment.postType]}`}
          >
            {POST_TYPE_LABELS[comment.postType]}
          </span>
          <span className="text-xs text-zinc-400">
            {formatTimelineDate(comment.createdAt)}
          </span>
        </div>
        <p className="whitespace-pre-wrap break-words text-[15px] leading-6 text-zinc-800">
          {comment.text}
        </p>
        <button
          type="button"
          onClick={() => onReply(comment)}
          className="mt-2 text-xs font-medium text-sky-700"
        >
          返信
        </button>
        {replies.length > 0 && (
          <ul className="mt-3 flex flex-col gap-3 border-l-2 border-sky-100 pl-3">
            {replies.map((reply) => (
              <li key={reply.id} className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold text-zinc-800">
                    {reply.authorName || "不明なユーザー"}
                  </span>
                  <span className="text-xs text-zinc-400">
                    {formatTimelineDate(reply.createdAt)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-700">
                  {reply.text}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function HistoryCard({ item }: { item: Extract<TimelineItem, { kind: "history" }> }) {
  const { history, actorName } = item;

  return (
    <li className="px-3">
      <details className="rounded-xl bg-zinc-100/80 px-3 py-2 text-zinc-500">
        <summary className="cursor-pointer text-xs leading-5">
          {actorName}が情報を更新しました・{formatTimelineDate(history.changedAt)}
        </summary>
        <div className="mt-2 border-t border-zinc-200 pt-2">
          {history.changes.length === 0 ? (
            <p className="text-xs">変更内容はありません</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {history.changes.map((change, index) => (
                <li key={`${history.id}-${change.field}-${index}`}>
                  <p className="text-xs font-semibold text-zinc-600">
                    {formatHistoryFieldLabel(change.field)}
                  </p>
                  <p className="whitespace-pre-wrap break-words text-xs">
                    {formatHistoryValue(change.oldValue)} → {formatHistoryValue(change.newValue)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </li>
  );
}

/**
 * コメントと変更履歴を同じ時系列で表示し、コメント投稿も行う。
 */
export function ThemeTimeline({ themeId }: ThemeTimelineProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [comments, setComments] = useState<ThemeComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [text, setText] = useState("");
  const [postType, setPostType] = useState<PostType>("comment");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ThemeComment | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadTimeline(themeId, user?.uid ?? null)
      .then(({ items: loadedItems, comments: loadedComments }) => {
        if (cancelled) return;
        setItems(loadedItems);
        setComments(loadedComments);
        setLoadError(null);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setItems([]);
        setComments([]);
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
      await createThemeComment(
        themeId,
        trimmed,
        user.uid,
        replyTarget ? "comment" : postType,
        replyTarget?.id ?? null
      );
      const { items: loadedItems, comments: loadedComments } = await loadTimeline(
        themeId,
        user.uid
      );
      setItems(loadedItems);
      setComments(loadedComments);
      setText("");
      setPostType("comment");
      setReplyTarget(null);
    } catch (error: unknown) {
      setSubmitError(toJapaneseFirestoreError(error, "write"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="flex flex-col gap-4 border-t border-zinc-200 pb-32 pt-6">
      <h2 className="text-sm font-semibold text-zinc-500">やり取り</h2>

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
              <CommentCard
                key={item.id}
                item={item}
                currentUid={user?.uid ?? null}
                replies={comments.filter(
                  (comment) => comment.parentCommentId === item.comment.id
                )}
                onReply={(comment) => {
                  setReplyTarget(comment);
                  setPostType("comment");
                  document.getElementById("comment-text")?.focus();
                }}
              />
            ) : (
              <HistoryCard key={item.id} item={item} />
            )
          )}
        </ul>
      )}

      <form
        onSubmit={handleSubmit}
        className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md flex-col gap-2 border-t border-zinc-200 bg-white/95 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur"
      >
        {replyTarget && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">
            <span className="min-w-0 truncate">
              {replyTarget.authorName || "ユーザー"}への返信
            </span>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="shrink-0 font-medium"
            >
              取消
            </button>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <label className="flex min-w-0 items-center gap-2 text-xs text-zinc-500">
            <span className="shrink-0">投稿タイプ</span>
            <select
              value={postType}
              onChange={(event) => setPostType(event.target.value as PostType)}
              disabled={submitting || !user || Boolean(replyTarget)}
              className="h-8 min-w-0 rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-sm text-zinc-800 disabled:opacity-50"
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
        </div>
        <div className="flex items-end gap-2">
          <label htmlFor="comment-text" className="sr-only">
            コメント本文
          </label>
          <textarea
            id="comment-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={2}
            maxLength={COMMENT_MAX_LENGTH}
            placeholder={replyTarget ? "返信を入力" : "メッセージを入力"}
            disabled={submitting || !user}
            className="min-h-12 min-w-0 flex-1 resize-none rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-base text-zinc-900 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={submitting || !user}
            aria-label={submitting ? "投稿中" : "投稿"}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-lg font-semibold text-white shadow-sm active:bg-zinc-700 disabled:opacity-50"
          >
            {submitting ? "…" : "↑"}
          </button>
        </div>
        {submitError && <p className="text-sm text-red-500">{submitError}</p>}
      </form>
    </section>
  );
}
