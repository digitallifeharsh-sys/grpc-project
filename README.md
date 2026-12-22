# Student Management gRPC + Custom Rate Limiter

A Node.js gRPC Student Management API with three custom rate-limiting algorithms and MySQL Primary–Replica routing.

## Architecture

```text
gRPC Client (x-client-id metadata)
          |
          v
   gRPC Server (HTTP/2)
          |
          v
 Rate Limit Interceptor
          |
   Fixed / Sliding / Token Bucket
          |
          v
     StudentService
       /       \
   Writes     Reads
     |          |
     v          v
 Primary      Replica
 :3306         :3307
     |
 rate_limit_logs
```

## Folder structure

```text
config/                  Database pools and rate-limit policies
grpc/                    gRPC server bootstrap
interceptors/            gRPC rate-limit interceptor
models/                  Student and rate-limit SQL
proto/                   Protocol Buffer contract
services/rateLimiter/    One file per rate-limit algorithm
services/                Student RPC handlers
validators/              Request validation
test/                    Unit and gRPC integration tests
docs/                    Database replication and setup guide
database.sql             Safe CREATE IF NOT EXISTS schema
index.js                 Startup and graceful shutdown
```

## Requirements

- Node.js 20 or newer
- MySQL 8.4 or compatible MySQL 8
- Primary MySQL on `127.0.0.1:3306`
- Replica MySQL on `127.0.0.1:3307`

## Quick start

```bash
npm install
cp .env.example .env
```

Set the Primary and Replica credentials in `.env`, then ensure the `rate_limiter_db` schema exists on Primary:

```bash
sudo mysql < database.sql
```

The SQL uses `CREATE DATABASE IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS`; it does not drop, truncate, or replace existing tables. Do not run it against a different database.

Configure the MySQL replication and application accounts using [docs/mysql-primary-replica.md](docs/mysql-primary-replica.md). Once both endpoints are ready:

```bash
npm run dev
```

Run automated tests:

```bash
npm test
```

## RPC methods

| RPC | Operation | Database path |
|---|---|---|
| `CreateStudent` | Insert student | Primary |
| `GetStudent` | Fetch by ID | Replica; Primary fallback if enabled |
| `GetAllStudents` | List students | Replica; Primary fallback if enabled |
| `UpdateStudent` | Update student | Primary |
| `DeleteStudent` | Delete student | Primary |

Create and update responses are read back from Primary so replication delay cannot make the RPC response stale immediately after a write. Rate-limit logs are also written to Primary.

## gRPC client metadata

Every StudentService request must send:

```text
x-client-id: client-A
```

Missing client metadata returns `UNAUTHENTICATED`. A request over its configured policy returns `RESOURCE_EXHAUSTED` and does not reach the student handler.

## Rate-limit policies

The algorithms are kept in separate modules under `services/rateLimiter/`:

- `fixedWindow.js`
- `slidingWindow.js`
- `tokenBucket.js`
- `index.js` selects an algorithm based on `config/rateLimitConfig.js`.

Counters are stored in process memory. They reset when Node.js restarts and are not shared across multiple Node.js processes. `x-client-id` is a demo client identifier, not authentication; use authenticated identities and TLS before exposing this service publicly.

## Notes

- `DB_READ_FALLBACK_TO_PRIMARY=true` allows the API to keep serving reads from Primary when Replica is unavailable. The app logs the fallback. Restart the app after restoring Replica so its health check can mark Replica healthy again.
- MySQL replication is configured at the database server level; this Node.js project only uses the two configured endpoints.
- `.env` is ignored by Git. Never commit database passwords.
