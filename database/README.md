# Database Migrations

SQL migrations for **MySQL 8.x / MariaDB 10.11+** live in `database/migrations/` using zero-padded numeric prefixes (`000_`, `001_`, `002_`, ...).

## Rules

- Never edit an already-applied migration file. Add a new numbered migration instead.
- Use `InnoDB` and `utf8mb4_unicode_ci` for all tables.
- Do not include dummy/mock business records in schema migrations.
- Never point local migration runs at a production database.
