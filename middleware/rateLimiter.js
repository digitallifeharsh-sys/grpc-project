import { checkRateLimit } from '../services/rateLimitService.js';
import { createRateLimitLog } from '../models/rateLimitModel.js';

const policies = {
  login: { algorithm: 'fixed-window', limit: 5, windowMs: 60_000 },
  register: { algorithm: 'fixed-window', limit: 3, windowMs: 60_000 },
  otp: { algorithm: 'fixed-window', limit: 5, windowMs: 60_000 },
  passwordReset: { algorithm: 'fixed-window', limit: 3, windowMs: 60_000 }
};

export const rateLimiter = (policyName) => async (req, res, next) => {
  const policy = policies[policyName];

  if (!policy) {
    return res.status(500).json({ success: false, message: 'Rate limit policy not found' });
  }

  // For this demo, use the direct client IP. Behind a trusted reverse proxy,
  // configure Express trust proxy correctly before relying on req.ip.
  const clientKey = `${req.ip}:${policyName}`;
  const result = checkRateLimit({ key: clientKey, policy });
  const allowed = result.allowed;

  res.setHeader('RateLimit-Limit', policy.limit);
  res.setHeader('RateLimit-Remaining', result.remaining);
  res.setHeader('RateLimit-Reset', Math.ceil(result.resetAt / 1000));

  try {
    await createRateLimitLog({
      clientKey,
      route: req.originalUrl,
      algorithm: policy.algorithm,
      allowed,
      requestCount: result.count,
      limitCount: policy.limit
    });
  } catch (error) {
    console.error('Rate limit log failed:', error.message);
  }

  if (!allowed) {
    return res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.',
      retryAt: new Date(result.resetAt).toISOString()
    });
  }

  next();
};
