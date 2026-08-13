import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import {
  arrayUnion,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type DocumentData,
} from "firebase/firestore";
import { firestoreDb } from "@/lib/firebase";

export type Invite = {
  groupId: string;
  expiresAt: Timestamp;
  usedAt: Timestamp | null;
  usedBy: string | null;
};

const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export function isValidInviteToken(token: string): boolean {
  return INVITE_TOKEN_PATTERN.test(token);
}

function toInvite(data: DocumentData): Invite | null {
  if (
    typeof data.groupId !== "string" ||
    data.groupId === "" ||
    !(data.expiresAt instanceof Timestamp) ||
    (data.usedAt !== null && !(data.usedAt instanceof Timestamp)) ||
    (data.usedBy !== null && typeof data.usedBy !== "string")
  ) {
    return null;
  }

  return {
    groupId: data.groupId,
    expiresAt: data.expiresAt,
    usedAt: data.usedAt,
    usedBy: data.usedBy,
  };
}

export async function fetchInvite(token: string): Promise<Invite | null> {
  if (!isValidInviteToken(token)) return null;

  const inviteSnap = await getDoc(doc(firestoreDb, "invites", token));
  if (!inviteSnap.exists()) return null;
  return toInvite(inviteSnap.data());
}

function userName(user: User): string {
  const displayName = user.displayName?.trim();
  if (displayName) return displayName;

  const emailName = user.email?.split("@")[0]?.trim();
  return emailName || "ユーザー";
}

/**
 * ユーザー所属の追加と招待の使用済み化を同じトランザクションで確定する。
 * Rulesでも同じ2書き込みが揃うことを検証し、片方だけの更新を拒否する。
 */
export async function acceptInvite(token: string, user: User): Promise<void> {
  if (!isValidInviteToken(token)) {
    throw new Error("招待URLが正しくありません");
  }

  const inviteRef = doc(firestoreDb, "invites", token);
  const userRef = doc(firestoreDb, "users", user.uid);

  await runTransaction(firestoreDb, async (transaction) => {
    const [inviteSnap, userSnap] = await Promise.all([
      transaction.get(inviteRef),
      transaction.get(userRef),
    ]);

    if (!inviteSnap.exists()) {
      throw new Error("招待が見つかりません");
    }

    const invite = toInvite(inviteSnap.data());
    if (!invite) throw new Error("招待データが正しくありません");
    if (invite.usedAt || invite.usedBy) {
      throw new Error("この招待URLはすでに使用されています");
    }
    if (invite.expiresAt.toMillis() <= Date.now()) {
      throw new Error("この招待URLの有効期限が切れています");
    }
    const groupRef = doc(firestoreDb, "groups", invite.groupId);

    if (userSnap.exists()) {
      const groupIds = userSnap.data().groupIds;
      if (!Array.isArray(groupIds)) {
        throw new Error("ユーザー情報が正しくありません");
      }
      if (groupIds.includes(invite.groupId)) {
        throw new Error("このグループにはすでに参加しています");
      }

      transaction.update(userRef, {
        groupIds: [...groupIds, invite.groupId],
        acceptedInviteToken: token,
        updatedAt: serverTimestamp(),
      });
    } else {
      transaction.set(userRef, {
        name: userName(user),
        email: user.email ?? "",
        isActive: true,
        groupIds: [invite.groupId],
        acceptedInviteToken: token,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    transaction.update(groupRef, {
      memberUids: arrayUnion(user.uid),
    });
    transaction.update(inviteRef, {
      usedAt: serverTimestamp(),
      usedBy: user.uid,
    });
  });
}

export function toJapaneseInviteError(error: unknown): string {
  if (error instanceof Error && !(error instanceof FirebaseError)) {
    return error.message;
  }
  if (error instanceof FirebaseError && error.code === "permission-denied") {
    return "招待を使用できませんでした。使用済みまたは期限切れの可能性があります";
  }
  return "招待の処理に失敗しました。通信環境を確認してもう一度お試しください";
}
