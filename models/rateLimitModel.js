import { executePrimary } from '../config/database.js';

export const createRateLimitLog = async ({
  clientKey,
  route,
  algorithm,
  allowed,
  requestCount,
  limitCount
}) => {
  await executePrimary(
    `INSERT INTO rate_limit_logs
      (client_key, route, algorithm, allowed, request_count, limit_count)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [clientKey, route, algorithm, allowed, requestCount, limitCount]
  );
};
