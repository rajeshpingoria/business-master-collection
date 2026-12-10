import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import {
  APPROVED_PRODUCTION_DB,
  loadCliEnvironment,
  promptHidden,
  runSuperAdminSetup,
  verifyDatabaseIdentity
} from '../src/cli/initSuperAdmin.js';
import { createAuthService } from '../src/modules/auth/auth.service.js';

function createMockRepository({ actualDb = APPROVED_PRODUCTION_DB, queryError = null } = {}) {
  const users = [];
  const auditLogs = [];

  return {
    users,
    auditLogs,

    async getCurrentDatabaseName() {
      if (queryError) throw queryError;
      return actualDb;
    },

    async countSuperAdmins() {
      return users.filter((u) => u.role === 'SUPER_ADMIN').length;
    },

    async createSuperAdmin({ employeeId, fullName, email, passwordHash }) {
      if (users.some((u) => u.role === 'SUPER_ADMIN')) {
        const err = new Error('A Super Admin account already exists');
        err.statusCode = 409;
        throw err;
      }
      const user = {
        id: users.length + 1,
        employeeId,
        fullName,
        email,
        passwordHash,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE'
      };
      users.push(user);
      auditLogs.push({
        userId: user.id,
        identifierAttempted: employeeId,
        eventType: 'SUPER_ADMIN_INITIALIZED',
        status: 'SUCCESS'
      });
      return {
        id: user.id,
        employeeId: user.employeeId,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        status: user.status
      };
    }
  };
}

describe('Stage E Super Admin CLI Database Identity & Security Guards', () => {
  it('continues when configured DB and live SELECT DATABASE() match approved production target', async () => {
    const db = await verifyDatabaseIdentity({
      envConfig: {
        NODE_ENV: 'production',
        DB_HOST: '127.0.0.1',
        DB_USER: 'u258838439_b2c_app',
        DB_NAME: APPROVED_PRODUCTION_DB
      },
      getCurrentDatabaseName: async () => APPROVED_PRODUCTION_DB
    });

    assert.equal(db, APPROVED_PRODUCTION_DB);
  });

  it('refuses execution when configured DB_NAME does not match approved production DB', async () => {
    let queried = false;
    await assert.rejects(
      () =>
        verifyDatabaseIdentity({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'u258838439_b2c_app',
            DB_NAME: 'u258838439_businessportal'
          },
          getCurrentDatabaseName: async () => {
            queried = true;
            return 'u258838439_businessportal';
          }
        }),
      /configured database .* does not match expected target/
    );
    assert.equal(queried, false);

    // Rejects arbitrary --expected-db override in production
    await assert.rejects(
      () =>
        verifyDatabaseIdentity({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'u258838439_b2c_app',
            DB_NAME: 'other_db'
          },
          cliArgs: { expectedDb: 'other_db' },
          getCurrentDatabaseName: async () => 'other_db'
        }),
      /expected database override does not match approved production database/
    );
  });

  it('refuses execution when SELECT DATABASE() returns a different database', async () => {
    await assert.rejects(
      () =>
        verifyDatabaseIdentity({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'u258838439_b2c_app',
            DB_NAME: APPROVED_PRODUCTION_DB
          },
          getCurrentDatabaseName: async () => 'u258838439_other_db'
        }),
      /live database identity "u258838439_other_db" does not match/
    );
  });

  it('refuses execution when SELECT DATABASE() returns null', async () => {
    await assert.rejects(
      () =>
        verifyDatabaseIdentity({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'u258838439_b2c_app',
            DB_NAME: APPROVED_PRODUCTION_DB
          },
          getCurrentDatabaseName: async () => null
        }),
      /live database identity "NULL" does not match/
    );
  });

  it('refuses execution cleanly without leaking details when SELECT DATABASE() query fails', async () => {
    await assert.rejects(
      () =>
        verifyDatabaseIdentity({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'u258838439_b2c_app',
            DB_NAME: APPROVED_PRODUCTION_DB
          },
          getCurrentDatabaseName: async () => {
            throw new Error('ER_ACCESS_DENIED_ERROR for secret@127.0.0.1');
          }
        }),
      (err) =>
        /unable to verify live database identity/.test(err.message) &&
        !err.message.includes('secret@127.0.0.1')
    );
  });

  it('refuses password entry when stdin is not an interactive TTY', async () => {
    await assert.rejects(
      () => promptHidden('Password: ', { isTTY: false }, { write() {} }),
      /Interactive TTY terminal is required/
    );
  });

  it('executes valid Super Admin initialization with bcryptjs cost 12, audit event, and duplicate refusal', async () => {
    const repository = createMockRepository({ actualDb: APPROVED_PRODUCTION_DB });
    const authSvc = createAuthService({
      repository,
      jwtSecret: 'test-super-admin-secret-minimum-32-chars-1234',
      saltRounds: 12
    });
    const logs = [];

    const firstRun = await runSuperAdminSetup({
      envConfig: {
        NODE_ENV: 'production',
        DB_HOST: '127.0.0.1',
        DB_USER: 'u258838439_b2c_app',
        DB_NAME: APPROVED_PRODUCTION_DB
      },
      repository,
      authSvc,
      promptIdentity: async () => ({
        employeeId: 'SA001',
        fullName: 'Chief Administrator',
        email: 'admin@pratap.example'
      }),
      promptPassword: async () => 'Strong@Pass123!',
      log: (msg) => logs.push(msg),
      errorLog: () => {}
    });

    assert.equal(firstRun.ok, true);
    assert.equal(firstRun.created.employeeId, 'SA001');
    assert.equal(firstRun.created.role, 'SUPER_ADMIN');
    assert.equal(repository.users.length, 1);
    assert.ok(repository.users[0].passwordHash.startsWith('$2'));
    assert.equal(bcrypt.getRounds(repository.users[0].passwordHash), 12);
    assert.equal(repository.auditLogs.length, 1);
    assert.equal(repository.auditLogs[0].eventType, 'SUPER_ADMIN_INITIALIZED');
    assert.equal(logs.some((l) => l.includes('Strong@Pass123!')), false);

    // Second run must refuse duplicate initialization before prompting
    let promptedSecondTime = false;
    await assert.rejects(
      () =>
        runSuperAdminSetup({
          envConfig: {
            NODE_ENV: 'production',
            DB_HOST: '127.0.0.1',
            DB_USER: 'u258838439_b2c_app',
            DB_NAME: APPROVED_PRODUCTION_DB
          },
          repository,
          authSvc,
          promptIdentity: async () => {
            promptedSecondTime = true;
            return {};
          },
          promptPassword: async () => 'Strong@Pass123!',
          log: () => {},
          errorLog: () => {}
        }),
      /Super Admin account already exists/
    );
    assert.equal(promptedSecondTime, false);
  });

  it('loads Hostinger root .env fallback without overwriting existing process.env variables', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bmc-cli-env-'));
    const backendEnvPath = path.join(tmpDir, 'backend.env');
    const rootEnvPath = path.join(tmpDir, 'root.env');

    await fs.writeFile(rootEnvPath, 'DB_HOST="127.0.0.1"\nDB_NAME="u258838439_b2c_coll"\nDB_USER="from_root"\n');
    await fs.writeFile(backendEnvPath, 'DB_USER="from_backend"\n');

    const envObj = { DB_HOST: 'injected-host' };
    loadCliEnvironment({ backendEnvPath, rootEnvPath, envObj });

    assert.equal(envObj.DB_HOST, 'injected-host');
    assert.equal(envObj.DB_USER, 'from_backend');
    assert.equal(envObj.DB_NAME, 'u258838439_b2c_coll');

    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});
