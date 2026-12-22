const buckets = new Map();

export const checkTokenBucket = ({ key, capacity, refillPerSecond, now = Date.now() }) => {
  if (!key || !Number.isInteger(capacity) || capacity < 1 ||
      !Number.isFinite(refillPerSecond) || refillPerSecond <= 0) {
    throw new TypeError('Token Bucket requires a key, positive integer capacity and positive refillPerSecond.');
  }

  const previous = buckets.get(key) || { tokens: capacity, updatedAt: now };
  const elapsedSeconds = Math.max(0, (now - previous.updatedAt) / 1000);
  const availableTokens = Math.min(
    capacity,
    previous.tokens + elapsedSeconds * refillPerSecond
  );
  const allowed = availableTokens >= 1;
  const remainingTokens = allowed ? availableTokens - 1 : availableTokens;

  buckets.set(key, { tokens: remainingTokens, updatedAt: now });

  return {
    allowed,
    count: Math.ceil(capacity - remainingTokens),
    remaining: Math.floor(remainingTokens),
    resetAt: allowed ? now : now + ((1 - remainingTokens) / refillPerSecond) * 1000
  };
};
