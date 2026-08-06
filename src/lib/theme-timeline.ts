import { Timestamp } from "firebase/firestore";
import type { ThemeComment } from "@/lib/firestore-comments";
import type { ThemeHistoryEntry } from "@/lib/firestore-history";
import type { ThemeHistoryChange } from "@/lib/firestore-themes";

export type TimelineItem =
  | {
      kind: "comment";
      id: string;
      sortAt: number;
      comment: ThemeComment;
    }
  | {
      kind: "history";
      id: string;
      sortAt: number;
      history: ThemeHistoryEntry;
      actorName: string;
    };

const FIELD_LABELS: Record<string, string> = {
  title: "タイトル",
  currentStatus: "現在の状況",
  nextAction: "次にすること",
  dueDate: "期限",
  nextCheckDate: "次回確認日",
  isActive: "今取り組んでいる",
  isContinuing: "継続して確認する",
  isDone: "終了した",
  activeOrder: "「今」の優先順位",
  continuingOrder: "「継続」の優先順位",
  participantUids: "関係者",
};

function timestampToSortAt(value: Timestamp | null): number {
  if (!value) return 0;
  try {
    return value.toMillis();
  } catch {
    return 0;
  }
}

/** フィールド名を日本語ラベルにする。未知の場合はそのまま表示する。 */
export function formatHistoryFieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

/** 履歴の値を画面表示用の文字列にする。 */
export function formatHistoryValue(
  value: ThemeHistoryChange["oldValue"]
): string {
  if (value === null) return "未設定";
  if (typeof value === "boolean") return value ? "ON" : "OFF";
  if (typeof value === "number") return String(value);
  return value;
}

/** 日時表示。未確定でも画面を壊さない。 */
export function formatTimelineDate(value: Timestamp | null): string {
  if (!value) {
    return "日時を取得中...";
  }

  try {
    return value.toDate().toLocaleString("ja-JP", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "日時を取得中...";
  }
}

/**
 * changedBy がログイン中ユーザーと一致し名前が取れた場合だけ氏名を使う。
 * それ以外は UID を出さず「ユーザー」と表示する。
 */
export function resolveHistoryActorName(
  changedBy: string,
  currentUid: string | null,
  currentUserName: string | null
): string {
  if (
    currentUid &&
    changedBy === currentUid &&
    currentUserName &&
    currentUserName !== ""
  ) {
    return currentUserName;
  }
  return "ユーザー";
}

/** コメントと履歴を時系列（古い→新しい）に統合する。 */
export function buildTimelineItems(
  comments: ThemeComment[],
  historyEntries: ThemeHistoryEntry[],
  currentUid: string | null,
  currentUserName: string | null
): TimelineItem[] {
  const items: TimelineItem[] = [
    ...comments.filter((comment) => !comment.parentCommentId).map((comment) => ({
      kind: "comment" as const,
      id: `comment-${comment.id}`,
      sortAt: timestampToSortAt(comment.createdAt),
      comment,
    })),
    ...historyEntries.map((history) => ({
      kind: "history" as const,
      id: `history-${history.id}`,
      sortAt: timestampToSortAt(history.changedAt),
      history,
      actorName: resolveHistoryActorName(
        history.changedBy,
        currentUid,
        currentUserName
      ),
    })),
  ];

  return items.sort((a, b) => {
    if (a.sortAt !== b.sortAt) return a.sortAt - b.sortAt;
    return a.id.localeCompare(b.id);
  });
}
