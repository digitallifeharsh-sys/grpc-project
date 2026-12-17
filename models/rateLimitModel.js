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

