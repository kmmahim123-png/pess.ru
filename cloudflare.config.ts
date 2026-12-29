import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "e454cdfdfb7f4fd47c691ddb4a3aaeba",
  worker: defineWorker({
    name: "deptsync-ru",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-28",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: "b777f598-bd22-4dce-9b60-4dee3897bc5b",
        name: "deptsync-ru-db",
      }),
      AI_PROVIDER: bindings.text("gemini"),
      GEMINI_MODEL: bindings.text("gemini-3.5-flash-lite"),
      SMS_PROVIDER: bindings.text("bulksmsbd"),
      SMS_PROVIDER_MODE: bindings.text("mock"),
      SMS_API_URL: bindings.text("http://bulksmsbd.net/api/smsapi"),
      SMS_MANY_URL: bindings.text("http://bulksmsbd.net/api/smsapimany"),
      SMS_BALANCE_URL: bindings.text("http://bulksmsbd.net/api/getBalanceApi"),
      SMS_SENDER_ID: bindings.text("8809617645780"),
      VAPID_SUBJECT: bindings.text("mailto:pess.office@ru.ac.bd"),
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: bindings.text(
        "BOgpPIxw2HRGD9ngV5KynvwIvt-9YzL7U29N0XmekzrPgyyTQm9igyzPC64kjcme_JwRHSY79ZmqZCUmLIgK-xY"
      ),
      COOKIE_SECURE: bindings.text("true"),
    },
  }),
});
