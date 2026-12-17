import { checkRateLimit } from '../services/rateLimitService.js';
import { createRateLimitLog } from '../models/rateLimitModel.js';

const policies = {
  login: { algorithm: 'fixed-window', limit: 5, windowMs: 60_000 },
  register: { algorithm: 'fixed-window', limit: 3, windowMs: 60_000 },
  otp: { algorithm: 'fixed-window', limit: 5, windowMs: 60_000 },
  passwordReset: { algorithm: 'fixed-window', limit: 3, windowMs: 60_000 }
};

export const rateLimiter = (policyName) => {
  const policy = policies[policyName];

  if (!policy) {
    throw new Error(`Unknown rate-limit policy: ${policyName}`);
  }

  return async (req, res, next) => {
    // Enable trust proxy only when the application is behind a known proxy.
    const clientKey = `${req.ip}:${policyName}`;

    let result;

    try {
      result = checkRateLimit({ key: clientKey, policy });
    } catch (error) {
      return next(error);
    }

    res.setHeader('RateLimit-Limit', policy.limit);
    res.setHeader('RateLimit-Remaining', result.remaining);
    res.setHeader('RateLimit-Reset', Math.ceil(result.resetAt / 1000));

    try {
      await createRateLimitLog({
        clientKey,
        route: req.originalUrl,
        algorithm: policy.algorithm,
        allowed: result.allowed,
        requestCount: result.count,
        limitCount: policy.limit
      });
    } catch (error) {
      // Logging failure should not silently change the rate-limit decision.
      console.error('Rate-limit log failed:', error.message);
    }

    if (!result.allowed) {
      const retryAfter = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
      res.setHeader('Retry-After', retryAfter);

      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again later.',
        retryAfter
      });
    }

    next();
  };
};
