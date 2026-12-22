import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkFixedWindow,
  checkSlidingWindow,
  checkTokenBucket,
  checkRateLimit
} from '../services/rateLimiter/index.js';

test('fixed window allows the configured number of requests and resets', () => {
  const key = `fixed-${process.pid}`;
  const first = checkFixedWindow({ key, limit: 2, windowMs: 1_000, now: 10_000 });
  const second = checkFixedWindow({ key, limit: 2, windowMs: 1_000, now: 10_100 });
  const third = checkFixedWindow({ key, limit: 2, windowMs: 1_000, now: 10_200 });
  const reset = checkFixedWindow({ key, limit: 2, windowMs: 1_000, now: 11_000 });

  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
  assert.equal(reset.allowed, true);
  assert.equal(reset.count, 1);
});

test('sliding window blocks until the oldest request leaves the window', () => {
  const key = `sliding-${process.pid}`;
  const first = checkSlidingWindow({ key, limit: 2, windowMs: 1_000, now: 20_000 });
  const second = checkSlidingWindow({ key, limit: 2, windowMs: 1_000, now: 20_200 });
  const blocked = checkSlidingWindow({ key, limit: 2, windowMs: 1_000, now: 20_300 });
  const allowedAgain = checkSlidingWindow({ key, limit: 2, windowMs: 1_000, now: 21_001 });

  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(blocked.allowed, false);
  assert.equal(allowedAgain.allowed, true);
});

test('token bucket refills over time and reports retry time', () => {
  const key = `bucket-${process.pid}`;
  const first = checkTokenBucket({ key, capacity: 2, refillPerSecond: 1, now: 30_000 });
  const second = checkTokenBucket({ key, capacity: 2, refillPerSecond: 1, now: 30_001 });
  const blocked = checkTokenBucket({ key, capacity: 2, refillPerSecond: 1, now: 30_002 });
  const refilled = checkTokenBucket({ key, capacity: 2, refillPerSecond: 1, now: 31_002 });

  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.resetAt > 30_002);
  assert.equal(refilled.allowed, true);
});

test('dispatcher rejects unsupported algorithms and invalid policies', () => {
  assert.throws(() => checkRateLimit({ key: 'invalid', policy: { algorithm: 'unknown' } }), TypeError);
  assert.throws(() => checkFixedWindow({ key: 'invalid', limit: 0, windowMs: 100 }), TypeError);
  assert.throws(() => checkSlidingWindow({ key: 'invalid', limit: 1, windowMs: 0 }), TypeError);
  assert.throws(() => checkTokenBucket({ key: 'invalid', capacity: 1, refillPerSecond: 0 }), TypeError);
});
