import { describe, it, expect } from '@jest/globals';
import { createRateLimiter, AIRateLimitError } from '../rate-limit';

describe('createRateLimiter', () => {
  it('allows calls up to the limit', () => {
    let t = 0;
    const limiter = createRateLimiter(3, 1000, () => t);
    expect(() => {
      limiter.take();
      limiter.take();
      limiter.take();
    }).not.toThrow();
  });

  it('throws once the window is full and reports the wait', () => {
    let t = 0;
    const limiter = createRateLimiter(2, 1000, () => t);
    limiter.take();
    t = 300;
    limiter.take();
    t = 400;
    try {
      limiter.take();
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(AIRateLimitError);
      expect((e as AIRateLimitError).retryAfterMs).toBe(600);
    }
  });

  it('frees slots as old calls leave the window', () => {
    let t = 0;
    const limiter = createRateLimiter(1, 1000, () => t);
    limiter.take();
    t = 1000;
    expect(() => limiter.take()).not.toThrow();
  });

  it('reset clears the window', () => {
    const limiter = createRateLimiter(1, 1000, () => 0);
    limiter.take();
    limiter.reset();
    expect(() => limiter.take()).not.toThrow();
  });
});
