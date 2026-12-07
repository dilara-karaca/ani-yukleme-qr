/**
 * Event access keys (SERVER-ONLY: reads secrets from process.env).
 *
 * The QR code points to `/event/<slug>?k=<key>`. Without the key the upload page and
 * the upload API refuse access, so knowing the (public) slug alone is not enough.
 *
 * Env format: EVENT_ACCESS_KEYS="yunus-merve:Xa9kQ2mP7wLc,baska-dugun:Q8w2..."
 * If an event has no key configured, it stays open (handy for local development).
 */
import crypto from "node:crypto";

export const ACCESS_KEY_HEADER = "x-event-key";

function parseAccessKeys(): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of (process.env.EVENT_ACCESS_KEYS ?? "").split(",")) {
    const [slug, key] = entry.split(":").map((part) => part?.trim());
    if (slug && key) map.set(slug.toLowerCase(), key);
  }
  return map;
}

export function getEventAccessKey(slug: string): string | null {
  return parseAccessKeys().get(slug.toLowerCase()) ?? null;
}

export function isEventProtected(slug: string): boolean {
  return getEventAccessKey(slug) !== null;
}

/** Constant-time comparison so the key cannot be guessed character by character. */
export function hasEventAccess(slug: string, provided: string | null | undefined): boolean {
  const expected = getEventAccessKey(slug);
  if (!expected) return true;
  if (!provided) return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Random URL-safe key, e.g. for EVENT_ACCESS_KEYS. 12 chars ≈ 71 bits of randomness. */
export function generateAccessKey(length = 12): string {
  const alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/l/I
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}
