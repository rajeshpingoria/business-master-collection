# Environment Setup

## Security Rules

1. **Never commit `.env` files.** Only `.env.example` templates belong in Git.
2. **Never connect to a production database** from local development or test machines.
3. Generate cryptographically strong random secrets (`>= 32` bytes) for JWT signing keys:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

## Backend Variables (`backend/.env`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development` | `development`, `test`, or `production` |
| `PORT` | Yes | `5000` | Express HTTP listening port |
| `APP_NAME` | No | `Business Master Collection API` | Display name reported in health checks |
| `LOG_LEVEL` | No | `info` | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `TRUST_PROXY` | No | `false` | Express reverse proxy setting (`false`, hop count `1..5`, `loopback`, `linklocal`, `uniquelocal`, or comma-separated IP/CIDR list). **`true` and `*` are rejected.** |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Global API rate limit window (ms) |
| `RATE_LIMIT_MAX` | No | `100` | Global API max requests per window per IP |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | No | `900000` | Login endpoint rate limit window (ms) |
| `LOGIN_RATE_LIMIT_MAX` | No | `10` | Max login attempts per window per IP |
| `DB_HOST` | No* | `127.0.0.1` | Local MySQL/MariaDB host (*required for readiness & migrations) |
| `DB_PORT` | No | `3306` | MySQL/MariaDB port |
| `DB_USER` | No* | — | Local database username |
| `DB_PASSWORD` | No* | — | Local database password |
| `DB_NAME` | No* | — | Local database schema name |
| `DB_CONNECTION_LIMIT` | No | `10` | `mysql2` connection pool size |
| `JWT_ACCESS_SECRET` | Yes (prod) | — | Access token signing secret (min 32 chars in production) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_DAYS` | No | `7` | Server-side max lifetime (days) for non-persistent sessions |
| `JWT_REFRESH_REMEMBER_ME_DAYS` | No | `30` | Persistent cookie & server-side lifetime (days) when `Remember Me` is checked |
| `BCRYPT_SALT_ROUNDS` | No | `12` | `bcryptjs` cost factor (`8..15`) |
| `COOKIE_SECURE` | No | `false` | Always forced `true` when `NODE_ENV=production`. Required `true` if `COOKIE_SAMESITE=none`. |
| `COOKIE_SAMESITE` | No | `lax` | `strict`, `lax`, or `none` (rejected if `COOKIE_SECURE=false` outside production) |

## Reverse Proxy Configuration (Hostinger / Nginx)

When deploying behind a reverse proxy (e.g., Nginx on Hostinger VPS):

1. Configure `TRUST_PROXY=1` (if a single Nginx instance sits directly in front of Node.js) or `TRUST_PROXY=loopback` (if Nginx proxies from `127.0.0.1` / `::1`). Never set `TRUST_PROXY=true`, which allows clients to spoof `X-Forwarded-For` and bypass login rate limiting.
2. Ensure Nginx forwards client IP and protocol headers:
   ```nginx
   proxy_set_header Host $host;
   proxy_set_header X-Real-IP $remote_addr;
   proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   proxy_set_header X-Forwarded-Proto $scheme;
   ```
3. Keep `NODE_ENV=production` and `COOKIE_SECURE=true` behind HTTPS termination.

## Local MySQL / MariaDB Testing Instructions

1. Create a **dedicated local development database** (never point to production):
   ```sql
   CREATE DATABASE business_master_collection_dev
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   ```
2. Update `backend/.env` with your local `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME=business_master_collection_dev`.
3. Run the ordered SQL migrations (`000` through `005`):
   ```bash
   npm --prefix backend run db:migrate
   ```
4. Initialize the first Super Admin account interactively (zero-echo password prompt):
   ```bash
   npm --prefix backend run setup:super-admin
   ```

## Frontend Variables (`frontend/.env`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_APP_NAME` | No | `Business Master Collection` | Application header/title |
| `VITE_API_BASE_URL` | Yes | `http://localhost:5000/api/v1` | Backend API base URL |
