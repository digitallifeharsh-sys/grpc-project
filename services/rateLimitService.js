const stores = {
  fixedWindow: new Map(),
  slidingWindow: new Map(),
  tokenBucket: new Map()
};

const cleanupExpired = (store, now) => {
  for (const [key, value] of store.entries()) {
    if (value.expiresAt && value.expiresAt <= now) store.delete(key);
  }
};

export const checkFixedWindow = ({ key, limit, windowMs, now = Date.now() }) => {
  const store = stores.fixedWindow;
  let entry = store.get(key);

  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + windowMs };
  }

  entry.count += 1;
  store.set(key, entry);

  return {
    allowed: entry.count <= limit,
    count: entry.count,
    remaining: Math.max(0, limit - entry.count),
    resetAt: entry.resetAt
  };
};

export const checkSlidingWindow = ({ key, limit, windowMs, now = Date.now() }) => {
  const store = stores.slidingWindow;
  const timestamps = (store.get(key) || []).filter((time) => now - time < windowMs);
  timestamps.push(now);
  store.set(key, timestamps);

  return {
    allowed: timestamps.length <= limit,
    count: timestamps.length,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt: timestamps[0] + windowMs
  };
};

export const checkTokenBucket = ({
  key, capacity, refillPerSecond, now = Date.now()
}) => {
  const store = stores.tokenBucket;
  const previous = store.get(key) || { tokens: capacity, updatedAt: now };
  const elapsedSeconds = Math.max(0, (now - previous.updatedAt) / 1000);
  const tokens = Math.min(capacity, previous.tokens + elapsedSeconds * refillPerSecond);
  const allowed = tokens >= 1;
  const nextTokens = allowed ? tokens - 1 : tokens;

  store.set(key, { tokens: nextTokens, updatedAt: now });

  return {
    allowed,
    count: Math.ceil(capacity - nextTokens),
    remaining: Math.floor(nextTokens),
    resetAt: now + (nextTokens >= 1 ? 0 : ((1 - nextTokens) / refillPerSecond) * 1000)
  };
};

export const checkRateLimit = ({ key, policy }) => {
  const now = Date.now();

  if (policy.algorithm === 'sliding-window') {
    return checkSlidingWindow({
      key, limit: policy.limit, windowMs: policy.windowMs, now
    });
  }

  if (policy.algorithm === 'token-bucket') {
    return checkTokenBucket({
      key,
      capacity: policy.limit,
      refillPerSecond: policy.refillPerSecond,
      now
    });
  }

  return checkFixedWindow({
    key, limit: policy.limit, windowMs: policy.windowMs, now
  });
};

// Periodic in-memory cleanup for fixed-window entries.
setInterval(() => {
  const now = Date.now();
  cleanupExpired(stores.fixedWindow, now);
}, 60_000).unref();
