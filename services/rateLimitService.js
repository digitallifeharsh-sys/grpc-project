const stores = {
  fixedWindow: new Map(),
  slidingWindow: new Map(),
  tokenBucket: new Map()
};

export const checkFixedWindow = ({ key, limit, windowMs, now = Date.now() }) => {
  if (!Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('Fixed Window requires a positive integer limit and positive windowMs.');
  }

  let entry = stores.fixedWindow.get(key);

  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + windowMs };
  }

  entry.count += 1;
  stores.fixedWindow.set(key, entry);

  return {
    allowed: entry.count <= limit,
    count: entry.count,
    remaining: Math.max(0, limit - entry.count),
    resetAt: entry.resetAt
  };
};

export const checkSlidingWindow = ({ key, limit, windowMs, now = Date.now() }) => {
  if (!Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('Sliding Window requires a positive integer limit and positive windowMs.');
  }

  const previous = stores.slidingWindow.get(key) || [];
  const timestamps = previous.filter((time) => now - time < windowMs && time <= now);
  const allowed = timestamps.length < limit;

  if (allowed) timestamps.push(now);

  stores.slidingWindow.set(key, timestamps);

  return {
    allowed,
    count: timestamps.length,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt: timestamps.length ? timestamps[0] + windowMs : now + windowMs
  };
};

export const checkTokenBucket = ({
  key, capacity, refillPerSecond, now = Date.now()
}) => {
  if (!Number.isInteger(capacity) || capacity < 1 ||
      !Number.isFinite(refillPerSecond) || refillPerSecond <= 0) {
    throw new TypeError('Token Bucket requires a positive integer capacity and positive refillPerSecond.');
  }

  const previous = stores.tokenBucket.get(key) || {
    tokens: capacity,
    updatedAt: now
  };

  const elapsedSeconds = Math.max(0, (now - previous.updatedAt) / 1000);
  const availableTokens = Math.min(
    capacity,
    previous.tokens + elapsedSeconds * refillPerSecond
  );
  const allowed = availableTokens >= 1;
  const tokens = allowed ? availableTokens - 1 : availableTokens;

  stores.tokenBucket.set(key, { tokens, updatedAt: now });

  return {
    allowed,
    count: Math.ceil(capacity - tokens),
    remaining: Math.floor(tokens),
    resetAt: allowed ? now : now + ((1 - tokens) / refillPerSecond) * 1000
  };
};

export const checkRateLimit = ({ key, policy }) => {
  if (!key || !policy) throw new TypeError('A client key and rate-limit policy are required.');

  switch (policy.algorithm) {
    case 'fixed-window':
      return checkFixedWindow({
        key, limit: policy.limit, windowMs: policy.windowMs
      });
    case 'sliding-window':
      return checkSlidingWindow({
        key, limit: policy.limit, windowMs: policy.windowMs
      });
    case 'token-bucket':
      return checkTokenBucket({
        key,
        capacity: policy.limit,
        refillPerSecond: policy.refillPerSecond
      });
    default:
      throw new TypeError(`Unsupported rate-limit algorithm: ${policy.algorithm}`);
  }
};
