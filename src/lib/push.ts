import webpush from "web-push";
import { prisma } from "./prisma";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:pess.office@ru.ac.bd";

  if (!publicKey || !privateKey) {
    return false;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
    return true;
  } catch (err) {
    console.warn("[DeptSync WebPush] VAPID init warning:", err);
    return false;
  }
}

export interface PushDispatchOptions {
  userId: string;
  title: string;
  body: string;
  type: string;
  url?: string;
  isUrgent?: boolean;
  scheduleChangeId?: string;
  skipDbLog?: boolean;
}

/**
 * Logs a notification in PostgreSQL NotificationLog AND dispatches real-time
 * Web Push notification to all subscribed devices (PC + Mobile) of the user.
 */
export async function createAndPushNotification(opts: PushDispatchOptions) {
  const {
    userId,
    title,
    body,
    type,
    url = "/dashboard",
    isUrgent = false,
    scheduleChangeId,
    skipDbLog = false,
  } = opts;

  let logEntry = null;
  if (!skipDbLog) {
    logEntry = await prisma.notificationLog.create({
      data: {
        userId,
        title,
        body,
        type,
        link: url,
        scheduleChangeId: scheduleChangeId || null,
        isUrgent,
      },
    });
  }

  const subs = await prisma.pushSubscription.findMany({
    where: { userId },
  });

  if (!subs.length || !ensureVapidConfigured()) {
    return {
      logged: Boolean(logEntry),
      logId: logEntry?.id,
      pushSent: 0,
      subscriptionsCount: subs.length,
    };
  }

  const payload = JSON.stringify({
    title,
    body,
    url,
    type,
    isUrgent,
    scheduleChangeId: scheduleChangeId || null,
    tag: `${type.toLowerCase()}-${logEntry?.id || Date.now()}`,
    timestamp: Date.now(),
  });

  let pushSent = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payload,
          {
            TTL: isUrgent ? 86400 : 3600,
            urgency: isUrgent ? "high" : "normal",
          }
        );
        pushSent++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        // Remove expired or revoked push endpoints
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: sub.id } })
            .catch(() => {});
        }
      }
    })
  );

  return {
    logged: Boolean(logEntry),
    logId: logEntry?.id,
    pushSent,
    subscriptionsCount: subs.length,
  };
}

/**
 * Notify all verified CRs assigned to a given Batch (Push + In-App NotificationLog)
 */
export async function notifyBatchCRs(opts: {
  batchId: string;
  title: string;
  body: string;
  type: string;
  url?: string;
  isUrgent?: boolean;
  scheduleChangeId?: string;
}) {
  const crs = await prisma.user.findMany({
    where: {
      role: "CR",
      batchId: opts.batchId,
    },
    select: { id: true, phone: true, name: true },
  });

  const results = await Promise.all(
    crs.map((cr) =>
      createAndPushNotification({
        userId: cr.id,
        title: opts.title,
        body: opts.body,
        type: opts.type,
        url: opts.url || "/dashboard/cr",
        isUrgent: opts.isUrgent,
        scheduleChangeId: opts.scheduleChangeId,
      })
    )
  );

  return { crs, results };
}
