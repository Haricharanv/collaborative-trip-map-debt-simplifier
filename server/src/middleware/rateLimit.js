/**
 * Lightweight in-memory sliding-window rate limiter middleware for Express routes.
 */
export function createRateLimiter({ windowMs = 60_000, max = 60, message = 'Too many requests, try again shortly' } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const windowStart = now - windowMs;

    const timestamps = (hits.get(key) || []).filter((ts) => ts > windowStart);
    timestamps.push(now);
    hits.set(key, timestamps);

    const remaining = Math.max(0, max - timestamps.length);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (timestamps.length > max) {
      return res.status(429).json({ error: message });
    }

    return next();
  };
}
