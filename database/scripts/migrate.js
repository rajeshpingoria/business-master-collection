import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const defaultMigrationsDir = path.resolve(rootDir, 'database/migrations');
const backendPkgPath = path.resolve(rootDir, 'backend/package.json');

const requireFromBackend = createRequire(backendPkgPath);
const dotenv = requireFromBackend('dotenv');
const mysql = requireFromBackend('mysql2/promise');

export function parseCliArgs(argv = []) {
  const result = {
    statusOnly: false,
    allowProduction: false,
    expectedDb: ''
  };

  for (const arg of argv) {
    if (arg === '--status') {
      result.statusOnly = true;
    } else if (arg === '--allow-production') {
      result.allowProduction = true;
    } else if (arg.startsWith('--expected-db=')) {
      result.expectedDb = arg.slice('--expected-db='.length).trim();
    }
  }

  return result;
}

export function validateMigrationGuard({ envConfig, cliArgs }) {
  const {
    DB_HOST,
    DB_PORT = '3306',
    DB_USER,
    DB_PASSWORD = '',
    DB_NAME,
    NODE_ENV = 'development',
    ALLOW_PRODUCTION_MIGRATIONS = 'false',
    EXPECTED_DB_NAME = ''
  } = envConfig;

  const expectedDb = cliArgs.expectedDb || EXPECTED_DB_NAME.trim();
  const productionAuthorized =
    cliArgs.allowProduction || ALLOW_PRODUCTION_MIGRATIONS === 'true';

  if (NODE_ENV === 'production' && !cliArgs.statusOnly) {
    if (!productionAuthorized || !expectedDb) {
      throw new Error(
        'Refusing production migration without explicit authorization: set ALLOW_PRODUCTION_MIGRATIONS=true (or --allow-production) AND EXPECTED_DB_NAME=<target_db> (or --expected-db=<target_db>).'
      );
    }
  }

  if (!DB_HOST || !DB_USER || !DB_NAME) {
    throw new Error(
      'Missing DB configuration. Set DB_HOST, DB_USER, and DB_NAME before running migrations.'
    );
  }

  if (expectedDb && DB_NAME !== expectedDb) {
    throw new Error(
      `Database identity mismatch: DB_NAME "${DB_NAME}" does not match expected target "${expectedDb}".`
    );
  }

  return {
    host: DB_HOST,
    port: Number(DB_PORT),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    expectedDb
  };
}

export async function runMigrations({
  envConfig = process.env,
  argv = [],
  migrationsDir = defaultMigrationsDir,
  createConnection = (opts) => mysql.createConnection(opts),
  log = console.log
} = {}) {
  const cliArgs = parseCliArgs(argv);
  const dbConfig = validateMigrationGuard({ envConfig, cliArgs });

  const entries = await fs.readdir(migrationsDir);
  const sqlFiles = entries.filter((name) => name.endsWith('.sql')).sort();

  const connection = await createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    multipleStatements: true,
    connectTimeout: 10000
  });

  try {
    const [[identity]] = await connection.query(
      'SELECT DATABASE() AS currentDb, VERSION() AS version'
    );

    if (!identity?.currentDb || identity.currentDb !== dbConfig.database) {
      throw new Error(
        `Connected database "${identity?.currentDb}" does not match expected "${dbConfig.database}".`
      );
    }
    if (dbConfig.expectedDb && identity.currentDb !== dbConfig.expectedDb) {
      throw new Error(
        `Connected database "${identity.currentDb}" does not match EXPECTED_DB_NAME "${dbConfig.expectedDb}".`
      );
    }

    if (cliArgs.statusOnly) {
      const [tableRows] = await connection.query(
        `SELECT COUNT(*) AS existsCount
         FROM information_schema.tables
         WHERE table_schema = ? AND table_name = 'schema_migrations'`,
        [identity.currentDb]
      );

      const appliedMap = new Map();
      if (Number(tableRows[0]?.existsCount || 0) > 0) {
        const [rows] = await connection.query(
          'SELECT filename, applied_at FROM schema_migrations ORDER BY filename ASC'
        );
        for (const row of rows) {
          appliedMap.set(row.filename, row.applied_at);
        }
      }

      const statusList = sqlFiles.map((file) => ({
        filename: file,
        applied: appliedMap.has(file),
        appliedAt: appliedMap.get(file) || null
      }));

      for (const item of statusList) {
        log(
          item.applied
            ? `[APPLIED] ${item.filename} (${item.appliedAt})`
            : `[PENDING] ${item.filename}`
        );
      }

      return {
        database: identity.currentDb,
        version: identity.version,
        statusList
      };
    }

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

    const executed = [];
    const skipped = [];

    for (const file of sqlFiles) {
      if (applied.has(file)) {
        log(`[SKIP] ${file} (already applied)`);
        skipped.push(file);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      await connection.beginTransaction();
      try {
        await connection.query(sql);
        await connection.query('INSERT INTO schema_migrations (filename) VALUES (?)', [file]);
        await connection.commit();
        log(`[DONE] ${file}`);
        executed.push(file);
      } catch (err) {
        await connection.rollback();
        throw new Error(`Migration "${file}" failed: ${err.message}`);
      }
    }

    log('Migrations complete.');
    return {
      database: identity.currentDb,
      version: identity.version,
      executed,
      skipped
    };
  } finally {
    await connection.end();
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  dotenv.config({ path: path.resolve(rootDir, 'backend/.env') });
  runMigrations({
    envConfig: process.env,
    argv: process.argv.slice(2)
  }).catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  });
}
