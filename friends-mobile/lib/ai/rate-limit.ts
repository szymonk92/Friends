/**
 * Client-side guard for AI calls. Every call spends the user's own API quota, so a
 * runaway loop or a double-tap storm should stop locally instead of burning it.
 * Sliding window, in memory (resets when the app restarts).
 */
export const AI_RATE_LIMIT = { maxCalls: 20, windowMs: 60_000 } as const;

export class AIRateLimitError extends Error {
  /** Milliseconds until a slot frees up. */
  retryAfterMs: number;
  constructor(retryAfterMs: number) {
    super(`Too many AI requests. Try again in ${Math.ceil(retryAfterMs / 1000)} s.`);
    this.name = 'AIRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

export function createRateLimiter(maxCalls: number, windowMs: number, now: () => number = Date.now) {
  let calls: number[] = [];
  return {
    /** Records a call, or throws AIRateLimitError if the window is full. */
    take() {
      const t = now();
      calls = calls.filter((c) => t - c < windowMs);
      if (calls.length >= maxCalls) {
        throw new AIRateLimitError(windowMs - (t - calls[0]));
      }
      calls.push(t);
    },
    reset() {
      calls = [];
    },
  };
}

export const aiRateLimiter = createRateLimiter(AI_RATE_LIMIT.maxCalls, AI_RATE_LIMIT.windowMs);
