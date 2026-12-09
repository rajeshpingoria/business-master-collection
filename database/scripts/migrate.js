import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const migrationsDir = path.resolve(rootDir, 'database/migrations');
const backendPkgPath = path.resolve(rootDir, 'backend/package.json');

const requireFromBackend = createRequire(backendPkgPath);
const dotenv = requireFromBackend('dotenv');
const mysql = requireFromBackend('mysql2/promise');

dotenv.config({ path: path.resolve(rootDir, 'backend/.env') });

const { DB_HOST, DB_PORT = '3306', DB_USER, DB_PASSWORD = '', DB_NAME, NODE_ENV } = process.env;

if (NODE_ENV === 'production') {
  console.error('Refusing to run local migration script when NODE_ENV=production.');
  process.exit(1);
}

if (!DB_HOST || !DB_USER || !DB_NAME) {
  console.error(
    'Missing DB configuration. Set DB_HOST, DB_USER, and DB_NAME in backend/.env before running migrations.'
  );
  process.exit(1);
}

async function runMigrations() {
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: Number(DB_PORT),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    multipleStatements: true
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        filename VARCHAR(255) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_schema_migrations_filename (filename)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [appliedRows] = await connection.query('SELECT filename FROM schema_migrations');
    const applied = new Set(appliedRows.map((row) => row.filename));

    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((name) => name.endsWith('.sql')).sort();

    for (const file of sqlFiles) {
      if (applied.has(file)) {
        console.log(`[SKIP] ${file} (already applied)`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      await connection.beginTransaction();
      try {
        await connection.query(sql);
        await connection.query('INSERT INTO schema_migrations (filename) VALUES (?)', [file]);
        await connection.commit();
        console.log(`[DONE] ${file}`);
      } catch (err) {
        await connection.rollback();
        throw err;
      }
    }

    console.log('Migrations complete.');
  } finally {
    await connection.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
