import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function Home() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.isAdmin) {
    redirect("/admin/dashboard");
  }

  if (user.memberships.length > 0) {
    redirect(`/restaurant/${user.memberships[0].tenantSlug}/orders`);
  }

  redirect("/login");
}
