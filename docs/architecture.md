# System Architecture

## 1. Overview

**Business Master Collection** follows a modular monolith backend and a feature-sliced React frontend, strictly separated into independent `frontend/`, `backend/`, `database/`, and `docs/` directories.

```text
[ Field Mobile / Admin Browser ]
               |
        HTTPS / JSON (CORS + JWT)
               |
               v
[ Express API Gateway Layer (/api/v1) ]
  ├── Security Middleware (helmet, cors, rate-limit)
  ├── Auth & RBAC Middleware (JWT verify, role guard)
  ├── Request Validation (Zod schemas)
  └── Feature Modules (health, auth, users, business-masters)
               |
        mysql2/promise Pool
               |
               v
[ MySQL / MariaDB (InnoDB, utf8mb4) ]
```

## 2. Role-Based Access Control (RBAC)

| Role | Primary Responsibilities |
| :--- | :--- |
| `FIELD_EMPLOYEE` | Create drafts, submit telecom business master records, view own submission status, resubmit returned records. |
| `ADMIN` | View all submitted records, verify/approve/reject records with remarks, manage field employee accounts, view audit trail. |

## 3. Security Architecture

- **Environment Validation:** Backend fails fast on startup if required configuration (`PORT`, `JWT_ACCESS_SECRET` when auth is enabled, etc.) is malformed or missing.
- **Database Isolation:** Connection pool uses lazy verification (`getPool` / `checkDatabaseHealth`) so local/CI liveness checks run safely without connecting to production databases.
- **HTTP Hardening:** `helmet` security headers, explicit `CORS_ORIGIN` allowlist, JSON body size caps, and API rate limiting.
- **Passwords & Tokens (Phase 2):** `bcryptjs` salted hashing, short-lived JWT access tokens, and revocable refresh tokens.
