import { createHash, timingSafeEqual } from "node:crypto";

const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;
const rateWindows = new Map<string, { startedAt: number; count: number }>();

function hashesMatch(candidate: string, expected: string): boolean {
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export function isInternalApiKeyValid(candidate: string | null, expected: string | undefined): boolean {
  if (!candidate || !expected) return false;
  return hashesMatch(candidate, expected);
}

export function consumeInternalApiRateLimit(key: string, now = Date.now()): boolean {
  const window = rateWindows.get(key);
  if (!window || now - window.startedAt >= RATE_WINDOW_MS) {
    rateWindows.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (window.count >= RATE_LIMIT) return false;
  window.count += 1;
  return true;
}

export function authorizeInternalApi(candidate: string | null, expected: string | undefined, now = Date.now()) {
  if (!expected) return { ok: false as const, status: 503, error: "Internal API is not configured" };
  if (!isInternalApiKeyValid(candidate, expected)) return { ok: false as const, status: 401, error: "Unauthorized" };
  const rateKey = createHash("sha256").update(expected).digest("hex");
  if (!consumeInternalApiRateLimit(rateKey, now)) {
    return { ok: false as const, status: 429, error: "Too many requests" };
  }
  return { ok: true as const };
}
