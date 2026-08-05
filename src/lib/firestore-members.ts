import { doc, getDoc } from "firebase/firestore";
import { firestoreDb } from "@/lib/firebase";
import { getPrimaryGroupId } from "@/lib/firestore-themes";

export type GroupMember = {
  uid: string;
  name: string;
};

/** ログインユーザーの先頭グループに所属する職員名を取得する。 */
export async function fetchGroupMembersForUser(
  uid: string
): Promise<GroupMember[]> {
  const groupId = await getPrimaryGroupId(uid);
  const groupSnap = await getDoc(doc(firestoreDb, "groups", groupId));

  if (!groupSnap.exists()) {
    throw new Error("所属グループが見つかりません");
  }

  const rawMemberUids = groupSnap.data().memberUids;
  const memberUids = Array.isArray(rawMemberUids)
    ? rawMemberUids.filter(
        (value: unknown): value is string =>
          typeof value === "string" && value !== ""
      )
    : [];

  const members = await Promise.all(
    memberUids.map(async (memberUid) => {
      const userSnap = await getDoc(doc(firestoreDb, "users", memberUid));
      if (!userSnap.exists()) return null;

      const name = userSnap.data().name;
      if (typeof name !== "string" || name.trim() === "") return null;

      return { uid: memberUid, name: name.trim() } satisfies GroupMember;
    })
  );

  return members
    .filter((member): member is GroupMember => member !== null)
    .sort((left, right) => left.name.localeCompare(right.name, "ja"));
}
