import { InviteClient } from "@/app/invite/[token]/invite-client";

/** GitHub Pages向け静的出力の雛形。任意トークンは404 fallbackで処理する。 */
export function generateStaticParams() {
  return [{ token: "invite-link-placeholder-token-000000" }];
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <InviteClient fallbackToken={token} />;
}
