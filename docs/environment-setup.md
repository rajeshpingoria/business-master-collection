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
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `DB_HOST` | No* | `127.0.0.1` | Local MySQL/MariaDB host (*required for readiness & migrations) |
| `DB_PORT` | No | `3306` | MySQL/MariaDB port |
| `DB_USER` | No* | — | Local database username |
| `DB_PASSWORD` | No* | — | Local database password |
| `DB_NAME` | No* | — | Local database schema name |
| `DB_CONNECTION_LIMIT` | No | `10` | `mysql2` connection pool size |
| `JWT_ACCESS_SECRET` | Phase 2 | — | Access token signing secret (min 32 chars) |
| `JWT_REFRESH_SECRET` | Phase 2 | — | Refresh token signing secret (min 32 chars) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token TTL |

## Frontend Variables (`frontend/.env`)

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_APP_NAME` | No | `Business Master Collection` | Application header/title |
| `VITE_API_BASE_URL` | Yes | `http://localhost:5000/api/v1` | Backend API base URL |
