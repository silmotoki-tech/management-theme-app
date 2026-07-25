import {
  Timestamp,
  collection,
  getDocs,
  orderBy,
  query,
  type DocumentData,
} from "firebase/firestore";
import { firestoreDb } from "@/lib/firebase";
import type { ThemeHistoryChange } from "@/lib/firestore-themes";

export type ThemeHistoryEntry = {
  id: string;
  changedBy: string;
  /** serverTimestamp反映前はnullになりうる。 */
  changedAt: Timestamp | null;
  changes: ThemeHistoryChange[];
};

function toHistoryChange(value: unknown): ThemeHistoryChange | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.field !== "string" || record.field === "") return null;

  const normalize = (
    input: unknown
  ): string | boolean | number | null => {
    if (input === undefined || input === null) return null;
    if (
      typeof input === "string" ||
      typeof input === "boolean" ||
      typeof input === "number"
    ) {
      return input;
    }
    return null;
  };

  return {
    field: record.field,
    oldValue: normalize(record.oldValue),
    newValue: normalize(record.newValue),
  };
}

function toThemeHistoryEntry(
  id: string,
  data: DocumentData
): ThemeHistoryEntry {
  const rawChanges = Array.isArray(data.changes) ? data.changes : [];
  const changes = rawChanges
    .map((item) => toHistoryChange(item))
    .filter((item): item is ThemeHistoryChange => item !== null);

  return {
    id,
    changedBy: typeof data.changedBy === "string" ? data.changedBy : "",
    changedAt: data.changedAt instanceof Timestamp ? data.changedAt : null,
    changes,
  };
}

/**
 * themes/{themeId}/history を changedAt の昇順で取得する。
 */
export async function fetchThemeHistory(
  themeId: string
): Promise<ThemeHistoryEntry[]> {
  const historyQuery = query(
    collection(firestoreDb, "themes", themeId, "history"),
    orderBy("changedAt", "asc")
  );
  const historySnap = await getDocs(historyQuery);

  return historySnap.docs.map((historyDoc) =>
    toThemeHistoryEntry(historyDoc.id, historyDoc.data())
  );
}
