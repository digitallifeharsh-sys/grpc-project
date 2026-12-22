const requestsByKey = new Map();

export const checkSlidingWindow = ({ key, limit, windowMs, now = Date.now() }) => {
  if (!key || !Number.isInteger(limit) || limit < 1 || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('Sliding Window requires a key, positive integer limit and positive windowMs.');
  }

  const previous = requestsByKey.get(key) || [];
  const activeRequests = previous.filter((timestamp) => (
    timestamp <= now && now - timestamp < windowMs
  ));
  const allowed = activeRequests.length < limit;

  if (allowed) activeRequests.push(now);
  requestsByKey.set(key, activeRequests);

  return {
    allowed,
    count: activeRequests.length,
    remaining: Math.max(0, limit - activeRequests.length),
    resetAt: activeRequests.length ? activeRequests[0] + windowMs : now + windowMs
  };
};
