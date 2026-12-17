# Student Management System — gRPC + Custom Rate Limiter

A Node.js Student Management System built with gRPC, Protocol Buffers and MySQL. A custom gRPC server interceptor protects each StudentService method with per-client rate limits.

## Architecture

```text
gRPC Client (x-client-id metadata)
          |
          v
   gRPC Server (HTTP/2)
          |
          v
 Rate Limit Interceptor
   | client + method key
   | Fixed / Sliding / Token Bucket
   | allow OR RESOURCE_EXHAUSTED
          |
          v
    StudentService
   | CreateStudent
   | GetStudent
   | GetAllStudents
   | UpdateStudent
   | DeleteStudent
          |
          v
      MySQL Database
      | students
      | rate_limit_logs
```

## Requirements and setup

- Node.js 20+
- MySQL 8+
- grpcurl (for testing)

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the database and tables:

   ```bash
   mysql -u root -p < database.sql
   ```

3. Configure environment:

   ```bash
   cp .env.example .env
   ```

   Update MySQL credentials in `.env`.

4. Start the gRPC server:

   ```bash
   npm run dev
   ```

   The server listens on `0.0.0.0:50051` by default.

## StudentService RPCs

Proto file: `proto/student.proto`

| RPC | Purpose |
| --- | --- |
| CreateStudent | Add a student |
| GetStudent | Fetch one student by ID |
| GetAllStudents | Fetch all students |
| UpdateStudent | Update student details |
| DeleteStudent | Delete a student |

Student fields: `id`, `name`, `email`, `course`.

## Rate limiter

The interceptor is registered when the gRPC server is created. It runs before the StudentService handler.

The client must send gRPC metadata:

```text
x-client-id: client-A
```

The counter key is composed from both client ID and the complete gRPC method path. Thus different clients and different RPC methods have independent counters.

### Example policies

| Client | Method | Algorithm | Limit |
| --- | --- | --- | --- |
| client-A | CreateStudent | Fixed Window | 10/min |
| client-B | CreateStudent | Sliding Window | 5/min |
| client-A | GetStudent | Sliding Window | 30/min |
| client-B | GetStudent | Fixed Window | 20/min |
| client-A | GetAllStudents | Token Bucket | 20 tokens, refill 1/sec |
| client-B | GetAllStudents | Token Bucket | 10 tokens, refill 0.5/sec |
| client-A | DeleteStudent | Fixed Window | 3/min |
| client-B | DeleteStudent | Fixed Window | 2/min |

Edit `config/rateLimitConfig.js` to change client/method policies. Unknown client IDs use that method's default policy, while still receiving an independent counter.

When the limit is exceeded, the interceptor returns gRPC status `RESOURCE_EXHAUSTED`; the StudentService handler is not executed. Rate-limit decisions are logged to MySQL in `rate_limit_logs`.

### Algorithms

- **Fixed Window:** counts requests in a fixed time window.
- **Sliding Window:** counts timestamps inside the rolling time window.
- **Token Bucket:** consumes one token per request and refills tokens over time.

## Test with grpcurl

List service methods:

```bash
grpcurl -plaintext localhost:50051 list
```

Create a student:

```bash
grpcurl -plaintext \
  -H 'x-client-id: client-A' \
  -import-path ./proto -proto student.proto \
  -d '{"name":"Aman Kumar","email":"aman@example.com","course":"BCA"}' \
  localhost:50051 student.StudentService/CreateStudent
```

Get a student:

```bash
grpcurl -plaintext -H 'x-client-id: client-A' \
  -import-path ./proto -proto student.proto \
  -d '{"id":1}' localhost:50051 student.StudentService/GetStudent
```

Get all students:

```bash
grpcurl -plaintext -H 'x-client-id: client-A' \
  -import-path ./proto -proto student.proto \
  -d '{}' localhost:50051 student.StudentService/GetAllStudents
```

Update a student:

```bash
grpcurl -plaintext -H 'x-client-id: client-A' \
  -import-path ./proto -proto student.proto \
  -d '{"id":1,"name":"Aman Kumar","email":"aman@example.com","course":"MCA"}' \
  localhost:50051 student.StudentService/UpdateStudent
```

Delete a student:

```bash
grpcurl -plaintext -H 'x-client-id: client-A' \
  -import-path ./proto -proto student.proto \
  -d '{"id":1}' localhost:50051 student.StudentService/DeleteStudent
```

To verify rate limiting, call `CreateStudent` repeatedly with the same client ID. Client B has a separate, lower policy. Different RPC methods also have independent counters.

## Important notes

- The rate-limit counters currently use in-process memory. They reset when the server restarts and are not shared across multiple server instances.
- `x-client-id` is a learning/demo identity header, not secure authentication. For production, derive client identity from verified API keys or authenticated credentials; do not trust arbitrary client-supplied IDs.
- The gRPC server currently uses insecure credentials for local development. Add TLS and authentication before exposing it publicly.
- Rate-limit logs are written asynchronously so a logging database issue does not delay the request decision.
