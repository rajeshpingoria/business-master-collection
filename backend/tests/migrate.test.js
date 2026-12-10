import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runMigrations, validateMigrationGuard } from '../../database/scripts/migrate.js';

describe('Migration Runner Safety & Production Guards', () => {
  it('blocks production migrations without explicit authorization and expected database', () => {
    assert.throws(
      () =>
        validateMigrationGuard({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'app_user',
            DB_NAME: 'u258838439_b2c_coll'
          },
          cliArgs: { statusOnly: false, allowProduction: false, expectedDb: '' }
        }),
      /Refusing production migration without explicit authorization/
    );

    assert.throws(
      () =>
        validateMigrationGuard({
          envConfig: {
            NODE_ENV: 'production',
            ALLOW_PRODUCTION_MIGRATIONS: 'true',
            DB_HOST: '127.0.0.1',
            DB_USER: 'app_user',
            DB_NAME: 'u258838439_b2c_coll'
          },
          cliArgs: { statusOnly: false, allowProduction: true, expectedDb: '' }
        }),
      /Refusing production migration without explicit authorization/
    );
  });

  it('rejects database identity mismatches before and after connecting', async () => {
    assert.throws(
      () =>
        validateMigrationGuard({
          envConfig: {
            NODE_ENV: 'production',
            ALLOW_PRODUCTION_MIGRATIONS: 'true',
            EXPECTED_DB_NAME: 'u258838439_b2c_coll',
            DB_HOST: '127.0.0.1',
            DB_USER: 'app_user',
            DB_NAME: 'wrong_database'
          },
          cliArgs: { statusOnly: false, allowProduction: true, expectedDb: '' }
        }),
      /Database identity mismatch/
    );

    await assert.rejects(
      () =>
        runMigrations({
          envConfig: {
            NODE_ENV: 'production',
            ALLOW_PRODUCTION_MIGRATIONS: 'true',
            EXPECTED_DB_NAME: 'u258838439_b2c_coll',
            DB_HOST: '127.0.0.1',
            DB_USER: 'app_user',
            DB_NAME: 'u258838439_b2c_coll'
          },
          createConnection: async () => ({
            async query(sql) {
              if (sql.includes('SELECT DATABASE()')) {
                return [[{ currentDb: 'u258838439_other_db', version: '12.3.4-MariaDB' }]];
              }
              throw new Error('Unexpected query');
            },
            async end() {}
          }),
          log: () => {}
        }),
      /does not match expected/
    );
  });

  it('skips already-applied migrations and stops immediately on SQL failure without marking failed migration', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bmc-mig-'));
    await fs.writeFile(path.join(tmpDir, '000_first.sql'), 'CREATE TABLE t1 (id INT);');
    await fs.writeFile(path.join(tmpDir, '001_bad.sql'), 'INVALID SQL;');
    await fs.writeFile(path.join(tmpDir, '002_never.sql'), 'CREATE TABLE t2 (id INT);');

    const recorded = ['000_first.sql'];
    let rolledBack = false;
    let closed = false;

    const fakeConnection = {
      async beginTransaction() {},
      async commit() {},
      async rollback() {
        rolledBack = true;
      },
      async end() {
        closed = true;
      },
      async query(sql, params) {
        if (sql.includes('SELECT DATABASE()')) {
          return [[{ currentDb: 'u258838439_b2c_coll', version: '12.3.4-MariaDB' }]];
        }
        if (sql.includes('CREATE TABLE IF NOT EXISTS schema_migrations')) {
          return [[]];
        }
        if (sql.includes('SELECT filename FROM schema_migrations')) {
          return [recorded.map((filename) => ({ filename }))];
        }
        if (sql.includes('INVALID SQL')) {
          throw new Error('Syntax error near INVALID SQL');
        }
        if (sql.includes('INSERT INTO schema_migrations')) {
          recorded.push(params[0]);
          return [[]];
        }
        return [[]];
      }
    };

    await assert.rejects(
      () =>
        runMigrations({
          envConfig: {
            NODE_ENV: 'production',
            ALLOW_PRODUCTION_MIGRATIONS: 'true',
            EXPECTED_DB_NAME: 'u258838439_b2c_coll',
            DB_HOST: '127.0.0.1',
            DB_USER: 'app_user',
            DB_NAME: 'u258838439_b2c_coll'
          },
          migrationsDir: tmpDir,
          createConnection: async () => fakeConnection,
          log: () => {}
        }),
      /Migration "001_bad.sql" failed/
    );

    assert.equal(rolledBack, true);
    assert.equal(closed, true);
    assert.deepEqual(recorded, ['000_first.sql']);
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('reports connection failure cleanly and supports read-only --status inspection', async () => {
    await assert.rejects(
      () =>
        runMigrations({
          envConfig: {
            NODE_ENV: 'development',
            DB_HOST: '127.0.0.1',
            DB_USER: 'app_user',
            DB_NAME: 'u258838439_b2c_coll'
          },
          createConnection: async () => {
            throw new Error('ECONNREFUSED 127.0.0.1:3306');
          },
          log: () => {}
        }),
      /ECONNREFUSED/
    );

    const statusResult = await runMigrations({
      envConfig: {
        NODE_ENV: 'production',
        DB_HOST: '127.0.0.1',
        DB_USER: 'app_user',
        DB_NAME: 'u258838439_b2c_coll'
      },
      argv: ['--status'],
      createConnection: async () => ({
        async query(sql) {
          if (sql.includes('SELECT DATABASE()')) {
            return [[{ currentDb: 'u258838439_b2c_coll', version: '12.3.4-MariaDB' }]];
          }
          if (sql.includes('information_schema.tables')) {
            return [[{ existsCount: 1 }]];
          }
          if (sql.includes('FROM schema_migrations')) {
            return [[{ filename: '000_migrations_log.sql', applied_at: '2026-12-10T05:00:00Z' }]];
          }
          throw new Error(`Unexpected write query in status mode: ${sql}`);
        },
        async end() {}
      }),
      log: () => {}
    });

    assert.equal(statusResult.statusList[0].filename, '000_migrations_log.sql');
    assert.equal(statusResult.statusList[0].applied, true);
    assert.equal(statusResult.statusList[1].applied, false);
  });
});
