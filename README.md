# gRPC Rate Limiter

A Node.js gRPC service that checks client requests against configurable rate-limit policies. The existing Express authentication demo and EJS dashboard remain available over HTTP.

## Architecture

```text
gRPC Client
    |
    | HTTP/2 + Protocol Buffers
    v
RateLimitService.CheckRateLimit
    |
    v
Rate Limit Engine
  |-- Fixed Window
  |-- Sliding Window
  |-- Token Bucket
    |
    +----> MySQL rate_limit_logs
    |
    +----> gRPC response (allowed / blocked / remaining / reset)
    
Express HTTP Dashboard :3000 ----> MySQL logs
gRPC server             :50051
```

## Requirements

- Node.js 20+
- MySQL 8+
- npm
- Optional for testing: grpcurl

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the database and tables:

   ```bash
   mysql -u root -p < database.sql
   ```

3. Configure environment variables:

   ```bash
   cp .env.example .env
   ```

   Set your MySQL credentials in `.env`. The default ports are HTTP `3000` and gRPC `50051`.

4. Start both servers:

   ```bash
   npm run dev
   ```

   Tailwind CSS is built automatically before the development server starts.

5. Open the dashboard at http://localhost:3000/rate-limits.

## gRPC API

Proto definition: `proto/rate_limit.proto`

Service: `ratelimiter.RateLimitService`

RPC: `CheckRateLimit(RateLimitRequest) returns (RateLimitResponse)`

Request fields:

| Field | Description |
| --- | --- |
| `client_key` | Stable identifier for the client |
| `route` | API/resource being protected |
| `algorithm` | `fixed-window`, `sliding-window`, or `token-bucket` |
| `limit` | Positive request limit or bucket capacity |
| `window_ms` | Window duration for fixed/sliding window |
| `refill_per_second` | Required refill rate for token bucket |

Example using grpcurl:

```bash
grpcurl -plaintext \
  -import-path ./proto \
  -proto rate_limit.proto \
  -d '{"clientKey":"demo-client","route":"/v1/orders","algorithm":"fixed-window","limit":5,"windowMs":60000}' \
  localhost:50051 ratelimiter.RateLimitService/CheckRateLimit
```

Repeat the same request more than five times inside the window. The response changes to `allowed: false` and includes `retryAfterSeconds`.

Token Bucket example request body:

```json
{
  "clientKey": "demo-client",
  "route": "/v1/orders",
  "algorithm": "token-bucket",
  "limit": 10,
  "refillPerSecond": 2
}
```

## Existing HTTP demo

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/otp/request`
- `GET /rate-limits`

The HTTP authentication demo still uses the same rate-limit engine and records activity in MySQL.

## Important limitations

- Rate-limit counters are currently stored in process memory. They reset when the Node.js process restarts and are not shared across multiple server instances. Use Redis or another shared atomic store before horizontal scaling.
- The gRPC listener currently uses insecure credentials for local development. Do not expose it publicly without TLS, authentication, authorization, and network access controls.
- The three algorithms are available to gRPC clients. The HTTP demo policies currently use Fixed Window by default.
- OTP delivery still depends on an external provider configured through `.env`.


## Student gRPC rate-limit interceptor

The gRPC server now registers a native `@grpc/grpc-js` server interceptor. It is designed to protect these StudentService method paths:

- `/student.StudentService/CreateStudent`
- `/student.StudentService/GetStudent`
- `/student.StudentService/GetAllStudents`
- `/student.StudentService/UpdateStudent`
- `/student.StudentService/DeleteStudent`

Policies are configured in `config/rateLimitConfig.js`. Each policy can select a different algorithm and limit for each client and method. The current examples configure `client-A` and `client-B`.

For a configured StudentService method, the caller must send its client identifier as gRPC metadata:

```text
x-client-id: client-A
```

The interceptor builds a separate counter key from the client ID and full gRPC method path. When a limit is exceeded, it returns gRPC status `RESOURCE_EXHAUSTED` before the service handler runs. Request decisions are also written to `rate_limit_logs`.

**Current repository status:** the interceptor and StudentService policies are in place, but this repository does not yet contain/register `student.proto` or StudentService CRUD handlers. The policies become active for those methods when that service is added. Existing `RateLimitService.CheckRateLimit` and the HTTP demo are left unaffected.

**Identity note:** `x-client-id` is currently a development identity header, not authentication. In production, populate/validate the client identity through an authenticated API key or verified credentials; do not trust arbitrary client-supplied IDs.
