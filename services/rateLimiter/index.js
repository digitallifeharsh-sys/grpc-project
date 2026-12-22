import { checkFixedWindow } from './fixedWindow.js';
import { checkSlidingWindow } from './slidingWindow.js';
import { checkTokenBucket } from './tokenBucket.js';

export { checkFixedWindow, checkSlidingWindow, checkTokenBucket };

export const checkRateLimit = ({ key, policy }) => {
  if (!key || !policy) {
    throw new TypeError('A rate-limit key and policy are required.');
  }

  switch (policy.algorithm) {
    case 'fixed-window':
      return checkFixedWindow({
        key,
        limit: policy.limit,
        windowMs: policy.windowMs
      });
    case 'sliding-window':
      return checkSlidingWindow({
        key,
        limit: policy.limit,
        windowMs: policy.windowMs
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
