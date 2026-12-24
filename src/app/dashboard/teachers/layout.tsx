import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function TeachersDirectoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role === "CR") {
    redirect("/dashboard/cr");
  }
  return <>{children}</>;
}
