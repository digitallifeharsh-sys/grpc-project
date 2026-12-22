const buckets = new Map();

export const checkFixedWindow = ({ key, limit, windowMs, now = Date.now() }) => {
  if (!key || !Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('Fixed Window requires a key, positive integer limit and positive windowMs.');
  }

  let bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt || now < bucket.startedAt) {
    bucket = { count: 0, startedAt: now, resetAt: now + windowMs };
  }

  bucket.count += 1;
  buckets.set(key, bucket);

  return {
    allowed: bucket.count <= limit,
    count: bucket.count,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt
  };
};
