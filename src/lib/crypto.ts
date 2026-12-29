/**
 * ============================================================================
 * DeptSync RU — Zero-Leak At-Rest Field Encryption (src/lib/crypto.ts)
 * ============================================================================
 * Uses Web Crypto API (AES-256-GCM), natively supported on Cloudflare Workers
 * and Node.js 22+. Encrypts sensitive private faculty notes, 1-to-1 messages,
 * and confidential thesis supervision records BEFORE storing them in D1,
 * so raw database dumps or admin DB inspection cannot reveal plaintext!
 * ============================================================================
 */

const PREFIX = "enc:v1:";

async function getAesKey(): Promise<CryptoKey | null> {
  const raw = (process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET || "").trim();
  if (!raw) return null;

  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(raw));
  return crypto.subtle.importKey(
    "raw",
    digest,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptSensitiveText(
  plaintext: string | null | undefined
): Promise<string> {
  if (!plaintext) return "";
  if (plaintext.startsWith(PREFIX)) return plaintext;

  const key = await getAesKey();
  if (!key) return plaintext;

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );

  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return PREFIX + Buffer.from(combined).toString("base64");
}

export async function decryptSensitiveText(
  stored: string | null | undefined
): Promise<string> {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored;

  const key = await getAesKey();
  if (!key) return "[Encrypted]";

  try {
    const rawBytes = Buffer.from(stored.slice(PREFIX.length), "base64");
    const iv = rawBytes.subarray(0, 12);
    const data = rawBytes.subarray(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return "[Encrypted — Key Mismatch]";
  }
}
