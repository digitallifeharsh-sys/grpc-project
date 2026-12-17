# Custom Rate Limiter

A small MVC-style Node.js project demonstrating a custom rate-limiting engine protecting authentication endpoints.

## Features

- Custom Fixed Window, Sliding Window and Token Bucket algorithms.
- Login, registration and OTP-request endpoints.
- External OTP provider configuration through environment variables.
- MySQL request logs and an EJS/Tailwind dashboard.
- No third-party rate-limiting package.

## Requirements

- Node.js 20+ (for built-in `fetch`)
- MySQL 8+
- npm

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the database and tables:

   ```bash
   mysql -u root -p < database.sql
   ```

3. Copy `.env.example` to `.env` and enter your MySQL credentials:

   ```bash
   cp .env.example .env
   ```

4. Build Tailwind CSS:

   ```bash
   npm run css:build
   ```

5. Start the server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000/rate-limits`.

In a second terminal, run `npm run css` while developing UI changes.

## API endpoints

- `POST /api/auth/register` — JSON: `{ "name": "Demo", "email": "demo@example.com", "password": "strongpassword" }`
- `POST /api/auth/login` — JSON: `{ "email": "demo@example.com", "password": "strongpassword" }`
- `POST /api/auth/otp/request` — JSON: `{ "phone": "+911234567890" }`

Example:

```bash
curl -i -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@example.com","password":"wrong"}'
```

Repeat a request beyond its configured limit to see HTTP `429 Too Many Requests`.

## OTP provider

Set `OTP_API_URL`, `OTP_API_KEY`, `OTP_API_KEY_HEADER`, and `OTP_API_KEY_PREFIX` in `.env`.

The included service sends a generic POST body:

```json
{ "phone": "+911234567890", "purpose": "login" }
```

OTP providers have different request formats. Update the payload and response handling in `services/otpService.js` to match the documentation for the provider you choose. The project does not generate or verify OTPs itself.

## Important limitations

- Rate-limit counters are in-memory and reset when the Node.js process restarts. They are suitable for learning and a single-process demo, not production or multi-instance deployments.
- For production, use shared atomic storage (for example Redis), trusted client identity, proxy-aware IP configuration, account-based login limits, and monitoring.
- The dashboard is a local demo and does not include admin authentication yet.
- The three algorithms are implemented in the reusable service. The current endpoint policies use Fixed Window by default; change the `algorithm` value in `middleware/rateLimiter.js` to test another algorithm.
- The OTP endpoint only requests delivery from an external provider; provider-specific OTP verification is not implemented.
- Add HTTPS, CSRF protection for browser forms, request validation, and stronger abuse controls before production use.

## Rate-limit behavior

- Each policy is keyed by client IP and policy name.
- Fixed Window, Sliding Window, and Token Bucket are implemented in `services/rateLimitService.js`.
- The middleware currently applies Fixed Window policies to login, registration, and OTP-request routes.
- Counters are stored in process memory for this learning project. They reset on restart and are not shared by multiple Node.js processes.
- Configure Express proxy trust only when deployed behind a known, trusted reverse proxy. Do not trust arbitrary forwarded headers.

## Authentication and OTP scope

The login route validates credentials and returns a JSON result; it does not create a login session or JWT. The OTP route forwards a request to the configured external provider. The generic payload must be adjusted to match that provider's documented API.
