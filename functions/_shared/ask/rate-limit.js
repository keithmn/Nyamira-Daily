// Per-user rate limit for the internal assistant: an in-memory sliding window keyed by the Access email.
// Limits (documented in docs/INTERNAL_CHAT.md): 10 questions per 10 minutes and 100 per day per person.
// Memory lives in one Worker isolate, so the limit is best effort (a new isolate starts empty). It protects the
// Workers AI free allowance and Neon free compute from a runaway loop; Cloudflare Access limits who can ask at all.
export const LIMITS = Object.freeze({ shortWindowMs: 10 * 60_000, shortMax: 10, dayWindowMs: 24 * 60 * 60_000, dayMax: 100 });

export function createRateLimiter(limits = LIMITS) {
  const seen = new Map(); // email -> timestamps (ms), oldest first
  return {
    /** Records a question and returns { ok, retryAfterSeconds }. */
    take(email, now = Date.now()) {
      const key = String(email || '').toLowerCase();
      const list = (seen.get(key) || []).filter((t) => now - t < limits.dayWindowMs);
      const recent = list.filter((t) => now - t < limits.shortWindowMs);
      if (recent.length >= limits.shortMax) {
        seen.set(key, list);
        return { ok: false, retryAfterSeconds: Math.ceil((recent[0] + limits.shortWindowMs - now) / 1000) };
      }
      if (list.length >= limits.dayMax) {
        seen.set(key, list);
        return { ok: false, retryAfterSeconds: Math.ceil((list[0] + limits.dayWindowMs - now) / 1000) };
      }
      list.push(now);
      seen.set(key, list);
      if (seen.size > 500) for (const k of [...seen.keys()].slice(0, seen.size - 500)) seen.delete(k);
      return { ok: true, retryAfterSeconds: 0 };
    },
  };
}
