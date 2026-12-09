import readline from 'node:readline/promises';
import { closePool } from '../config/db.js';
import { env } from '../config/env.js';
import { authRepository } from '../modules/auth/auth.repository.js';
import { authService } from '../modules/auth/auth.service.js';
import { superAdminSchema } from '../modules/auth/auth.validation.js';

function promptHidden(label) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('Interactive TTY terminal is required for secure password entry.'));
      return;
    }

    process.stdout.write(label);
    const stdin = process.stdin;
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
          process.stdout.write('\n');
          reject(new Error('Setup aborted by user.'));
          return;
        }
        if (ch === '\r' || ch === '\n') {
          cleanup();
          process.stdout.write('\n');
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

async function main() {
  if (!env.isDbConfigured) {
    console.error('Database environment variables (DB_HOST, DB_USER, DB_NAME) must be configured.');
    process.exitCode = 1;
    return;
  }

  const existingCount = await authRepository.countSuperAdmins();
  if (existingCount > 0) {
    console.error('Refusing execution: A Super Admin account already exists.');
    process.exitCode = 1;
    return;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  let employeeId;
  let fullName;
  let email;

  try {
    console.log('=== Business Master Collection: One-Time Super Admin Setup ===');
    employeeId = (await rl.question('Employee ID: ')).trim();
    fullName = (await rl.question('Full Name: ')).trim();
    email = (await rl.question('Corporate Email: ')).trim();
  } finally {
    rl.close();
  }

  const password = await promptHidden('Password (hidden): ');
  const confirmPassword = await promptHidden('Confirm Password (hidden): ');

  if (password !== confirmPassword) {
    console.error('Passwords do not match.');
    process.exitCode = 1;
    return;
  }

  const parsed = superAdminSchema.safeParse({
    employeeId,
    fullName,
    email,
    password
  });

  if (!parsed.success) {
    console.error('Validation failed:', parsed.error.flatten().fieldErrors);
    process.exitCode = 1;
    return;
  }

  const created = await authService.initializeSuperAdmin(parsed.data);
  console.log(
    `Super Admin initialized successfully (Employee ID: ${created.employeeId}, Role: ${created.role}).`
  );
}

main()
  .catch((error) => {
    console.error('Super Admin setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
