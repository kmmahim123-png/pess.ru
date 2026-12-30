import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <DashboardShell
      user={{
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        designation: user.designation,
        department: user.department,
        isExternal: user.isExternal,
        homeDepartment: user.homeDepartment,
        batchId: user.batchId,
        batchName: user.batch?.name || null,
        reminderMinutes: user.reminderMinutes,
      }}
    >
      {children}
    </DashboardShell>
  );
}
