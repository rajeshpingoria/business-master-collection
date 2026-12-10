import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { superAdminSchema } from '../modules/auth/auth.validation.js';

export const APPROVED_PRODUCTION_DB = 'u258838439_b2c_coll';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '../..');
const repoRootDir = path.resolve(backendDir, '..');

export function parseCliArgs(argv = []) {
  let expectedDb = '';
  for (const arg of argv) {
    if (arg.startsWith('--expected-db=')) {
      expectedDb = arg.slice('--expected-db='.length).trim();
    }
  }
  return { expectedDb };
}

/**
 * Loads backend/.env and (as fallback for Hostinger managed deployments) root .env
 * without overwriting variables already injected into process.env.
 */
export function loadCliEnvironment({
  backendEnvPath = path.join(backendDir, '.env'),
  rootEnvPath = path.join(repoRootDir, '.env'),
  envObj = process.env
} = {}) {
  for (const candidatePath of [backendEnvPath, rootEnvPath]) {
    if (fs.existsSync(candidatePath)) {
      dotenv.config({
        path: candidatePath,
        processEnv: envObj,
        override: false,
        quiet: true
      });
    }
  }
}

/**
 * Verifies both configured DB_NAME and live SELECT DATABASE() identity before any DB writes.
 */
export async function verifyDatabaseIdentity({
  envConfig = process.env,
  cliArgs = { expectedDb: '' },
  getCurrentDatabaseName,
  approvedProductionDb = APPROVED_PRODUCTION_DB
}) {
  const dbHost = String(envConfig.DB_HOST || '').trim();
  const dbUser = String(envConfig.DB_USER || '').trim();
  const configuredDb = String(envConfig.DB_NAME || '').trim();
  const nodeEnv = String(envConfig.NODE_ENV || 'development').trim();

  if (!dbHost || !dbUser || !configuredDb) {
    throw new Error(
      'Database environment variables (DB_HOST, DB_USER, DB_NAME) must be configured.'
    );
  }

  const requestedExpected = cliArgs.expectedDb || String(envConfig.EXPECTED_DB_NAME || '').trim();
  const expectedDb = nodeEnv === 'production' ? approvedProductionDb : requestedExpected || configuredDb;

  if (nodeEnv === 'production' && requestedExpected && requestedExpected !== approvedProductionDb) {
    throw new Error(
      'Refusing initialization: expected database override does not match approved production database.'
    );
  }

  if (configuredDb !== expectedDb) {
    throw new Error(
      `Refusing initialization: configured database "${configuredDb}" does not match expected target "${expectedDb}".`
    );
  }

  let actualDb;
  try {
    actualDb = await getCurrentDatabaseName();
  } catch {
    throw new Error('Refusing initialization: unable to verify live database identity.');
  }

  if (!actualDb || actualDb !== expectedDb || actualDb !== configuredDb) {
    throw new Error(
      `Refusing initialization: live database identity "${actualDb ?? 'NULL'}" does not match expected target "${expectedDb}".`
    );
  }

  return actualDb;
}

export function promptHidden(label, stdin = process.stdin, stdout = process.stdout) {
  return new Promise((resolve, reject) => {
    if (!stdin?.isTTY) {
      reject(new Error('Interactive TTY terminal is required for secure password entry.'));
      return;
    }

    stdout.write(label);
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';

    function cleanup() {
      stdin.removeListener('data', onData);
      if (stdin.isTTY) {
        stdin.setRawMode(Boolean(wasRaw));
      }
      stdin.pause();
    }

    function onData(chunk) {
      for (const ch of chunk) {
        if (ch === '\u0003') {
          cleanup();
          stdout.write('\n');
          reject(new Error('Setup aborted by user.'));
          return;
        }
        if (ch === '\r' || ch === '\n') {
          cleanup();
          stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
          continue;
        }
        value += ch;
      }
    }

    stdin.on('data', onData);
  });
}

async function defaultPromptIdentity() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  try {
    console.log('=== Business Master Collection: One-Time Super Admin Setup ===');
    const employeeId = (await rl.question('Employee ID: ')).trim();
    const fullName = (await rl.question('Full Name: ')).trim();
    const email = (await rl.question('Corporate Email: ')).trim();
    return { employeeId, fullName, email };
  } finally {
    rl.close();
  }
}

export async function runSuperAdminSetup({
  envConfig = process.env,
  argv = [],
  repository,
  authSvc,
  promptIdentity = defaultPromptIdentity,
  promptPassword = promptHidden,
  log = console.log,
  errorLog = console.error,
  approvedProductionDb = APPROVED_PRODUCTION_DB
}) {
  const cliArgs = parseCliArgs(argv);

  await verifyDatabaseIdentity({
    envConfig,
    cliArgs,
    getCurrentDatabaseName: () => repository.getCurrentDatabaseName(),
    approvedProductionDb
  });

  const existingCount = await repository.countSuperAdmins();
  if (existingCount > 0) {
    throw new Error('Refusing execution: A Super Admin account already exists.');
  }

  const { employeeId, fullName, email } = await promptIdentity();
  const password = await promptPassword('Password (hidden): ');
  const confirmPassword = await promptPassword('Confirm Password (hidden): ');

  if (password !== confirmPassword) {
    errorLog('Passwords do not match.');
    return { ok: false, reason: 'PASSWORD_MISMATCH' };
  }

  const parsed = superAdminSchema.safeParse({
    employeeId,
    fullName,
    email,
    password
  });

  if (!parsed.success) {
    errorLog('Validation failed:', parsed.error.flatten().fieldErrors);
    return { ok: false, reason: 'VALIDATION_FAILED' };
  }

  const created = await authSvc.initializeSuperAdmin(parsed.data);
  log(
    `Super Admin initialized successfully (Employee ID: ${created.employeeId}, Role: ${created.role}).`
  );
  return { ok: true, created };
}

async function main() {
  loadCliEnvironment();

  const [{ closePool }, { authRepository }, { authService }] = await Promise.all([
    import('../config/db.js'),
    import('../modules/auth/auth.repository.js'),
    import('../modules/auth/auth.service.js')
  ]);

  try {
    const result = await runSuperAdminSetup({
      envConfig: process.env,
      argv: process.argv.slice(2),
      repository: authRepository,
      authSvc: authService
    });
    if (!result.ok) {
      process.exitCode = 1;
    }
  } finally {
    await closePool();
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  main().catch((error) => {
    console.error('Super Admin setup failed:', error.message);
    process.exitCode = 1;
  });
}
