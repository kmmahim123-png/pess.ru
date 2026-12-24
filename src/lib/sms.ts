/**
 * ============================================================================
 * DeptSync RU — Modular Bangladeshi Bulk SMS Gateway Adapter (src/lib/sms.ts)
 * ============================================================================
 *
 * Primary Supported Gateway: BulkSMSBD (http://bulksmsbd.net)
 *   - Single SMS (POST/GET): http://bulksmsbd.net/api/smsapi
 *     Params: { api_key, type: 'text', number: '8801XXXXXXXXX', senderid, message }
 *   - Bulk Many-to-Many (POST JSON): http://bulksmsbd.net/api/smsapimany
 *     Body: { api_key, senderid, messages: JSON.stringify([{ to, message }]) }
 *   - Balance Check (GET): http://bulksmsbd.net/api/getBalanceApi?api_key=YOUR_KEY
 *   - Note: Disable IP Whitelist in BulkSMSBD dashboard to avoid error 1032 on Vercel/Cloud.
 *
 * How to map query/body parameters for other Bangladeshi Bulk SMS Providers:
 *   1. GreenWeb BD (http://api.greenweb.com.bd/api.php):
 *      POST form-urlencoded -> { token: SMS_API_KEY, to: '017XXXXXXXX', message }
 *   2. Alpha SMS BD (https://api.sms.net.bd/sendsms):
 *      POST form-urlencoded -> { api_key: SMS_API_KEY, to: '88017XXXXXXXX', sender_id: SMS_SENDER_ID, msg: message }
 *   3. SSL Wireless (https://smsplus.sslwireless.com/api/v3/send-sms):
 *      POST JSON -> { api_token: SMS_API_KEY, sid: SMS_SENDER_ID, msisdn: '88017XXXXXXXX', sms: message, csms_id: cuid }
 *
 * BulkSMSBD Response Codes:
 *   - 202  : SMS Submitted Successfully
 *   - 1001 : Invalid Number
 *   - 1002 : Sender ID Invalid or Disabled
 *   - 1007 : Insufficient Balance
 *   - 1012 : Masking SMS must be in Bengali
 *   - 1032 : IP Not Whitelisted in BulkSMSBD Dashboard
 * ============================================================================
 */

import { normalizeBdPhoneGateway } from "./phone";

const BULKSMSBD_ERRORS: Record<number, string> = {
  202: "SMS Submitted Successfully",
  1001: "Invalid Mobile Number (1001)",
  1002: "Sender ID Invalid or Disabled (1002)",
  1007: "Insufficient Gateway Balance (1007)",
  1012: "Masking SMS requires Bengali text (1012)",
  1032: "Server IP Not Whitelisted in BulkSMSBD Dashboard (1032)",
};

function getSmsConfig() {
  return {
    MODE: (process.env.SMS_PROVIDER_MODE || "mock").toLowerCase() as "mock" | "live",
    PROVIDER: (process.env.SMS_PROVIDER || "bulksmsbd").toLowerCase(),
    API_KEY: process.env.SMS_API_KEY || "",
    SENDER_ID: process.env.SMS_SENDER_ID || "8809617645780",
    API_URL: process.env.SMS_API_URL || "http://bulksmsbd.net/api/smsapi",
    MANY_URL: process.env.SMS_MANY_URL || "http://bulksmsbd.net/api/smsapimany",
    BALANCE_URL:
      process.env.SMS_BALANCE_URL || "http://bulksmsbd.net/api/getBalanceApi",
  };
}

export interface SmsSendResult {
  ok: boolean;
  mode: "mock" | "live";
  to?: string;
  responseCode?: number | null;
  statusMessage?: string;
  gatewayResponse?: unknown;
  error?: string;
}

/**
 * Send a single SMS via configured BD gateway (or log cleanly in mock mode)
 */
export async function sendSingleSms(
  phone: string,
  message: string
): Promise<SmsSendResult> {
  const cfg = getSmsConfig();
  const to = normalizeBdPhoneGateway(phone);

  if (!to || to.length < 13 || !to.startsWith("8801")) {
    return {
      ok: false,
      mode: cfg.MODE,
      error: "Invalid Bangladesh mobile number",
    };
  }

  if (cfg.MODE === "mock") {
    console.log(
      `\n┌──────────────────────────────────────────────────────────────┐` +
        `\n│ [DeptSync RU - MOCK SMS GATEWAY]                             │` +
        `\n│ To      : +${to.padEnd(50)}│` +
        `\n│ Sender  : ${cfg.SENDER_ID.padEnd(51)}│` +
        `\n│ Message : ${message.slice(0, 50).padEnd(51)}│` +
        (message.length > 50
          ? `\n│           ${message.slice(50, 101).padEnd(51)}│`
          : "") +
        `\n└──────────────────────────────────────────────────────────────┘\n`
    );
    return {
      ok: true,
      mode: "mock",
      to,
      responseCode: 202,
      statusMessage: "Mock SMS logged to server console",
    };
  }

  if (!cfg.API_KEY) {
    console.error("[DeptSync SMS Error]: SMS_PROVIDER_MODE=live but SMS_API_KEY is missing");
    return {
      ok: false,
      mode: "live",
      to,
      error: "SMS gateway is not configured (missing SMS_API_KEY)",
    };
  }

  try {
    const body = new URLSearchParams({
      api_key: cfg.API_KEY,
      type: "text",
      number: to,
      senderid: cfg.SENDER_ID,
      message,
    });

    const res = await fetch(cfg.API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(15000),
    });

    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }

    const code = data?.response_code ? Number(data.response_code) : null;
    const ok = code === 202 || (code === null && res.ok && text.includes("202"));

    return {
      ok,
      mode: "live",
      to,
      responseCode: code,
      statusMessage: code ? BULKSMSBD_ERRORS[code] || `Code ${code}` : text,
      gatewayResponse: data || text,
      ...(ok ? {} : { error: code ? BULKSMSBD_ERRORS[code] || `SMS Error ${code}` : text }),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "SMS Gateway unreachable";
    console.error("[DeptSync SMS Error]:", msg);
    return {
      ok: false,
      mode: "live",
      to,
      error: msg,
    };
  }
}

/**
 * Send Bulk / Many-to-Many SMS via BulkSMSBD smsapimany endpoint
 * Includes automatic 5-message parallel chunk fallback if smsapimany fails.
 */
export async function sendBulkSms(
  items: Array<{ phone: string; message: string }>
) {
  const cfg = getSmsConfig();
  const prepared = items
    .map((x) => ({
      to: normalizeBdPhoneGateway(x.phone),
      message: String(x.message || "").trim(),
    }))
    .filter((x) => x.to.length === 13 && x.to.startsWith("8801") && x.message);

  if (!prepared.length) {
    return { ok: false, mode: cfg.MODE, sent: 0, error: "No valid BD mobile numbers" };
  }

  if (cfg.MODE === "mock") {
    for (const item of prepared) {
      await sendSingleSms(item.to, item.message);
    }
    return {
      ok: true,
      mode: "mock" as const,
      deliveryMethod: "mock_console",
      sent: prepared.length,
      total: prepared.length,
    };
  }

  if (!cfg.API_KEY) {
    return {
      ok: false,
      mode: "live" as const,
      sent: 0,
      total: prepared.length,
      error: "SMS gateway is not configured (missing SMS_API_KEY)",
    };
  }

  // Primary: BulkSMSBD Many-to-Many JSON endpoint
  try {
    const res = await fetch(cfg.MANY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: cfg.API_KEY,
        senderid: cfg.SENDER_ID,
        messages: JSON.stringify(prepared),
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json();
    if (Number(data?.response_code) === 202) {
      return {
        ok: true,
        mode: "live" as const,
        deliveryMethod: "bulksmsbd_many",
        sent: prepared.length,
        total: prepared.length,
        gatewayResponse: data,
      };
    }
  } catch {
    // Fall through to 5-item chunked parallel dispatch
  }

  let sent = 0;
  for (let i = 0; i < prepared.length; i += 5) {
    const chunk = prepared.slice(i, i + 5);
    const out = await Promise.all(
      chunk.map((x) =>
        sendSingleSms(x.to, x.message).catch(() => ({ ok: false }))
      )
    );
    sent += out.filter((r) => r.ok).length;
  }

  return {
    ok: sent > 0,
    mode: "live" as const,
    deliveryMethod: "chunked_fallback",
    sent,
    total: prepared.length,
  };
}

/**
 * Send 6-digit OTP SMS for Account Registration or Password Reset
 */
export async function sendOtpSms(
  phone: string,
  otp: string,
  purpose: "REGISTER" | "RESET"
) {
  const actionLabel =
    purpose === "REGISTER" ? "Account Verification" : "Password Reset";
  const message = `[DeptSync RU] Your ${actionLabel} OTP is ${otp}. Valid for 5 minutes. Do not share this code. - Dept. of PESS, RU`;
  return sendSingleSms(phone, message);
}

/**
 * Urgent SMS helper used when a teacher checks "Also notify CR via SMS"
 * during an urgent class cancellation, reschedule, or extra class booking.
 */
export async function sendUrgentSms(phone: string, message: string) {
  const prefixed = message.startsWith("[DeptSync RU]")
    ? message
    : `[DeptSync RU URGENT] ${message}`;
  return sendSingleSms(phone, prefixed);
}

/**
 * Check BulkSMSBD Gateway Balance (for Admin Settings Dashboard)
 */
export async function checkSmsBalance() {
  const cfg = getSmsConfig();
  if (cfg.MODE === "mock") {
    return {
      ok: true,
      mode: "mock" as const,
      balance: "Mock Mode (Unlimited Dev Credits)",
      provider: cfg.PROVIDER,
    };
  }

  if (!cfg.API_KEY) {
    return {
      ok: false,
      mode: "live" as const,
      provider: cfg.PROVIDER,
      error: "SMS gateway is not configured (missing SMS_API_KEY)",
    };
  }

  try {
    const url = `${cfg.BALANCE_URL}?api_key=${encodeURIComponent(cfg.API_KEY)}`;
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return {
      ok: res.ok,
      mode: "live" as const,
      balance: data?.balance ?? text,
      provider: cfg.PROVIDER,
      raw: data || text,
    };
  } catch (err) {
    return {
      ok: false,
      mode: "live" as const,
      error: err instanceof Error ? err.message : "Failed to fetch balance",
    };
  }
}
