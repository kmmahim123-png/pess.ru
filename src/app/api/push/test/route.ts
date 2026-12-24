import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAndPushNotification } from "@/lib/push";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const result = await createAndPushNotification({
    userId: user.id,
    title: "🔔 DeptSync RU — Test Alert Verified!",
    body: `Hello ${user.name}! Push Notifications, Sound Chime & Vibration ([300,100,300,100,300]) are working properly.`,
    type: "TEST",
    url: "/dashboard/settings",
    isUrgent: true,
  });

  return NextResponse.json({
    ok: true,
    ...result,
  });
}
