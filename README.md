# Business Master Collection

Enterprise telecom business master data collection, verification, and approval platform.

Field employees capture and submit telecom business master records from mobile or desktop devices, while administrators review, verify, and approve submissions with role-based access control and audit traceability.

---

## Architecture Overview

```text
B2C-Data Collection/
├── frontend/              # React 19 + Vite + Tailwind CSS v4 corporate UI
├── backend/               # Node.js + Express REST API + JWT/RBAC foundation
├── database/
│   ├── migrations/        # Ordered SQL migrations for MySQL / MariaDB
│   └── scripts/           # Safe SQL migration runner (local/dev use)
└── docs/                  # Architecture, API conventions, and setup guides
```

### Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router, Lucide React |
| **Backend** | Node.js (ESM), Express, `mysql2`, `helmet`, `cors`, `zod`, `pino` |
| **Database** | MySQL 8.x / MariaDB 10.11+ |
| **Auth & Security** | JWT (Access + Refresh architecture), `bcryptjs`, Role-Based Access Control (RBAC) |

---

## Getting Started (Local Development)

### Prerequisites

- Node.js `>= 22.x` (tested on `v24.21.0`)
- npm `>= 10.x`
- Local MySQL 8.x or MariaDB 10.11+ instance (optional for initial health check; do **not** point `.env` to production)

### 1. Environment Configuration

Copy the environment templates and fill in local values:

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

See [docs/environment-setup.md](./docs/environment-setup.md) for all variables and security rules.

### 2. Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Run Database Migrations (Local Only)

When your local MySQL/MariaDB database is ready:

```bash
cd backend
npm run db:migrate
```

### 4. Start Development Servers

```bash
# Terminal 1 — Backend API (default http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend App (default http://localhost:5173)
cd frontend
npm run dev
```

### 5. Verify Health-Check Endpoints

- **Liveness:** `GET http://localhost:5000/api/v1/health`
- **Readiness:** `GET http://localhost:5000/api/v1/health/ready`

---

## Documentation

- [System Architecture](./docs/architecture.md)
- [API Conventions](./docs/api-conventions.md)
- [Environment Setup](./docs/environment-setup.md)

---

## Security & Operational Guardrails

- Never commit `.env` files, secrets, or database credentials.
- Never connect local development instances to production databases.
- Production deployments and migrations are managed through controlled CI/CD pipelines only.
