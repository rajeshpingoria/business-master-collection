# API Conventions

All REST endpoints are versioned under `/api/v1`.

## Standard Success Response

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "UP"
  },
  "meta": {
    "timestamp": "2026-12-09T07:20:00.000Z"
  }
}
```

## Standard Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": []
  },
  "meta": {
    "timestamp": "2026-12-09T07:20:00.000Z"
  }
}
```

## Health-Check Endpoints

| Endpoint | Purpose | Success Codes |
| :--- | :--- | :--- |
| `GET /api/v1/health` | Liveness probe (process uptime & environment) | `200 OK` |
| `GET /api/v1/health/ready` | Readiness probe (verifies MySQL/MariaDB connectivity when configured) | `200 OK` / `503 Service Unavailable` |
