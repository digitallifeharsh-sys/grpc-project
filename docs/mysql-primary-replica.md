# MySQL 8.4 Primary–Replica

Existing Ubuntu instances: Primary `127.0.0.1:3306` (`server_id=1`), Replica `127.0.0.1:3307` (`server_id=2`). Only `rate_limiter_db` is replicated; do not change other databases. Replica must keep `read_only=ON`, `super_read_only=ON`, and `replicate-wild-do-table=rate_limiter_db.%`.

## 1. Check Primary

```bash
sudo mysql -e "SHOW VARIABLES WHERE Variable_name IN ('server_id','log_bin','binlog_format','gtid_mode');"
```

Expected: `1`, `ON`, `ROW`, `OFF` respectively. This guide uses binary-log file/position, not GTID.

## 2. Create the replication account on Primary

```bash
sudo mysql
```

```sql
CREATE USER IF NOT EXISTS 'replication_user'@'127.0.0.1' IDENTIFIED BY 'STRONG_REPLICATION_PASSWORD';
GRANT REPLICATION SLAVE, REPLICATION CLIENT ON *.* TO 'replication_user'@'127.0.0.1';
FLUSH PRIVILEGES;
```

## 3. Take a fresh seed dump

```bash
sudo mysqldump --single-transaction --routines --triggers --events --source-data=2 --databases rate_limiter_db | gzip > ~/rate_limiter_db-seed.sql.gz
zgrep -m1 -E '^-- CHANGE (REPLICATION SOURCE|MASTER) TO' ~/rate_limiter_db-seed.sql.gz
```

Keep the exact `SOURCE_LOG_FILE` and `SOURCE_LOG_POS` shown in that dump. Do not use a later binlog position.

## 4. Restore only this database to Replica

```bash
gzip -dc ~/rate_limiter_db-seed.sql.gz | sudo mysql --protocol=SOCKET --socket=/var/lib/mysql-replica/mysql-replica.sock -uroot
sudo mysql --protocol=SOCKET --socket=/var/lib/mysql-replica/mysql-replica.sock -uroot -e "USE rate_limiter_db; SHOW TABLES;"
```

Expected tables: `students` and `rate_limit_logs`.

## 5. Configure the Replica channel

```bash
sudo mysql --protocol=SOCKET --socket=/var/lib/mysql-replica/mysql-replica.sock -uroot
```

Replace all placeholders with the password and exact coordinates from Step 3:

```sql
CHANGE REPLICATION SOURCE TO
 SOURCE_HOST='127.0.0.1', SOURCE_PORT=3306,
 SOURCE_USER='replication_user', SOURCE_PASSWORD='STRONG_REPLICATION_PASSWORD',
 SOURCE_LOG_FILE='BINLOG_FILE_FROM_DUMP', SOURCE_LOG_POS=BINLOG_POSITION_FROM_DUMP,
 GET_SOURCE_PUBLIC_KEY=1;
START REPLICA;
SHOW REPLICA STATUS\G
```

Confirm `Replica_IO_Running: Yes`, `Replica_SQL_Running: Yes`, and empty `Last_IO_Error` / `Last_SQL_Error`. Stop if either thread is not running.

## 6. Create the Node app account on both instances

The `mysql` system database is not part of this filtered replication, so create the same app account separately on Primary and Replica with the same strong password.

Primary (`sudo mysql`, port 3306):

```sql
CREATE USER IF NOT EXISTS 'grpc_app'@'127.0.0.1' IDENTIFIED BY 'STRONG_APP_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limiter_db.* TO 'grpc_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```

Replica (connect using its socket):

```sql
CREATE USER IF NOT EXISTS 'grpc_app'@'127.0.0.1' IDENTIFIED BY 'THE_SAME_APP_PASSWORD';
GRANT SELECT ON rate_limiter_db.* TO 'grpc_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```

## 7. Configure and start Node.js

Copy `.env.example` to `.env`; set the same app password for both endpoints:

```dotenv
DB_NAME=rate_limiter_db
DB_PRIMARY_HOST=127.0.0.1
DB_PRIMARY_PORT=3306
DB_PRIMARY_USER=grpc_app
DB_PRIMARY_PASSWORD=YOUR_APP_PASSWORD
DB_REPLICA_HOST=127.0.0.1
DB_REPLICA_PORT=3307
DB_REPLICA_USER=grpc_app
DB_REPLICA_PASSWORD=YOUR_APP_PASSWORD
DB_READ_FALLBACK_TO_PRIMARY=true
```

```bash
npm install
npm test
npm run dev
```

## Behavior and verification

Insert a test row into `rate_limiter_db.students` on Primary, then query Replica; remove the test row on Primary after verifying. Only `rate_limiter_db.%` tables replicate. App writes and rate-limit logs go to Primary; student reads go to Replica. Create/update responses are read back from Primary to avoid lag. Apply schema changes on Primary; matching DDL is replicated. Do not write directly to Replica. Replication is not a backup. Rate-limit counters are in memory and reset when Node restarts; they are not shared across Node processes.
