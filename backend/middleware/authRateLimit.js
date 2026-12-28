function createAuthRateLimiter(maxAttempts = 20, windowMs = 15 * 60 * 1000) {
  const attempts = new Map();

  return (req, res, next) => {
    const now = Date.now();
    // Remove expired entries so the in-memory list does not grow indefinitely.
    for (const [ip, entry] of attempts) {
      if (entry.resetAt <= now) attempts.delete(ip);
    }
    const key = req.ip;
    const entry = attempts.get(key) || { count: 0, resetAt: now + windowMs };
    if (entry.count >= maxAttempts) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ message: 'Too many authentication attempts. Please try again later.' });
    }
    entry.count += 1;
    attempts.set(key, entry);
    return next();
  };
}

module.exports = createAuthRateLimiter;
