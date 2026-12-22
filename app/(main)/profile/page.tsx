import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const username = session.username;
  if (!username) {
    redirect("/settings/account");
  }

  redirect(`/profile/${encodeURIComponent(username)}/edit`);
}
