import mysql from 'mysql2/promise';

const database = process.env.DB_NAME || 'rate_limiter_db';
const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT || 10);
const readFallbackEnabled = process.env.DB_READ_FALLBACK_TO_PRIMARY !== 'false';

const primaryPool = mysql.createPool({
  host: process.env.DB_PRIMARY_HOST || process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PRIMARY_PORT || process.env.DB_PORT || 3306),
  user: process.env.DB_PRIMARY_USER || process.env.DB_USER || 'root',
  password: process.env.DB_PRIMARY_PASSWORD ?? process.env.DB_PASSWORD ?? '',
  database,
  waitForConnections: true,
  connectionLimit,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

const replicaPool = mysql.createPool({
  host: process.env.DB_REPLICA_HOST || '127.0.0.1',
  port: Number(process.env.DB_REPLICA_PORT || 3307),
  user: process.env.DB_REPLICA_USER || process.env.DB_PRIMARY_USER || process.env.DB_USER || 'root',
  password: process.env.DB_REPLICA_PASSWORD ?? process.env.DB_PRIMARY_PASSWORD ?? process.env.DB_PASSWORD ?? '',
  database,
  waitForConnections: true,
  connectionLimit,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

let replicaHealthy = false;

const pingPool = async (pool) => {
  const connection = await pool.getConnection();

  try {
    await connection.ping();
  } finally {
    connection.release();
  }
};

const isConnectionError = (error) => [
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CON_COUNT_ERROR'
].includes(error?.code);

export const testDatabaseConnections = async () => {
  await pingPool(primaryPool);
  console.log(`Primary MySQL connected (${process.env.DB_PRIMARY_HOST || process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PRIMARY_PORT || process.env.DB_PORT || 3306})`);

  try {
    await pingPool(replicaPool);
    replicaHealthy = true;
    console.log(`Replica MySQL connected (${process.env.DB_REPLICA_HOST || '127.0.0.1'}:${process.env.DB_REPLICA_PORT || 3307})`);
  } catch (error) {
    replicaHealthy = false;

    if (!readFallbackEnabled) throw error;

    console.warn(`Replica MySQL is unavailable; read queries will use Primary. ${error.message}`);
  }
};

export const executePrimary = (sql, values = []) => primaryPool.execute(sql, values);

export const executeRead = async (sql, values = []) => {
  if (!replicaHealthy && readFallbackEnabled) {
    return primaryPool.execute(sql, values);
  }

  try {
    return await replicaPool.execute(sql, values);
  } catch (error) {
    if (!readFallbackEnabled || !isConnectionError(error)) throw error;

    replicaHealthy = false;
    console.warn(`Replica connection lost; this read is falling back to Primary. ${error.message}`);
    return primaryPool.execute(sql, values);
  }
};

export const closeDatabaseConnections = async () => {
  await Promise.allSettled([primaryPool.end(), replicaPool.end()]);
};
