import pool from '../config/database.js';

export const createRateLimitLog = async ({
  clientKey, route, algorithm, allowed, requestCount, limitCount
}) => {
  await pool.execute(
    `INSERT INTO rate_limit_logs
      (client_key, route, algorithm, allowed, request_count, limit_count)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [clientKey, route, algorithm, allowed, requestCount, limitCount]
  );
};

export const getRecentRateLimitLogs = async (limit = 50) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const [rows] = await pool.query(
    `SELECT id, client_key, route, algorithm, allowed, request_count,
            limit_count, created_at
     FROM rate_limit_logs ORDER BY id DESC LIMIT ${safeLimit}`
  );
  return rows;
};

export const getRateLimitSummary = async () => {
  const [rows] = await pool.query(
    `SELECT
       COUNT(*) AS total_requests,
       SUM(allowed = 1) AS allowed_requests,
       SUM(allowed = 0) AS blocked_requests
     FROM rate_limit_logs
     WHERE created_at >= NOW() - INTERVAL 24 HOUR`
  );
  return rows[0];
};
