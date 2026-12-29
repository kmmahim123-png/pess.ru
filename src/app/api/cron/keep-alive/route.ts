import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Daily Keep-Alive endpoint for Supabase Free Tier.
 * Updates a single row in SystemHeartbeat so Supabase records real DB read/write
 * activity every 24h and never pauses due to 7-day inactivity.
 */
export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const row = await prisma.systemHeartbeat.upsert({
      where: { id: "supabase-keep-alive" },
      update: {
        pingedAt: now,
        source: authHeader ? "vercel-cron" : "manual-ping",
        note: `Last active ping at ${now.toISOString()}`,
      },
      create: {
        id: "supabase-keep-alive",
        pingedAt: now,
        source: authHeader ? "vercel-cron" : "manual-ping",
        note: `Initial ping at ${now.toISOString()}`,
      },
    });

    return NextResponse.json({
      ok: true,
      heartbeat: row,
    });
  } catch (err) {
    console.error("[keep-alive error]:", err);
    return NextResponse.json(
      { ok: false, error: "Database heartbeat failed" },
      { status: 500 }
    );
  }
}
