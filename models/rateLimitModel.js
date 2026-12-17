import pool from '../config/database.js';

export const createRateLimitTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rate_limit_logs (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      client_key VARCHAR(255) NOT NULL,
      route VARCHAR(500) NOT NULL,
      algorithm VARCHAR(50) NOT NULL,
      allowed TINYINT(1) NOT NULL DEFAULT 1,
      request_count INT UNSIGNED NOT NULL DEFAULT 0,
      limit_count INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_rate_limit_logs_created_at (created_at),
      INDEX idx_rate_limit_logs_client_key (client_key),
      INDEX idx_rate_limit_logs_route (route)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  console.log('Rate limit logs table ready');
};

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
