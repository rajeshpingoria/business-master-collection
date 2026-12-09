import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  resetBootstrapLockForTesting,
  runSessionBootstrap
} from '../src/features/auth/sessionBootstrap.js';

describe('AuthContext bootstrapSession behavior', () => {
  beforeEach(() => {
    resetBootstrapLockForTesting();
  });

  it('transitions first-time 401 visitor silently into anonymous state with zero visible error', async () => {
    let storedToken = 'stale-token';
    const outcome = await runSessionBootstrap({
      ensureCsrf: async () => 'csrf-123',
      refreshSession: async () => {
        const err = new Error('Refresh token is required');
        err.status = 401;
        err.code = 'UNAUTHORIZED';
        throw err;
      },
      setToken: (t) => {
        storedToken = t;
      }
    });

    assert.equal(outcome.status, 'anonymous');
    assert.equal(outcome.user, null);
    assert.equal(outcome.connectionError, null);
    assert.equal(storedToken, null);
  });

  it('handles expired refresh session cleanly without surfacing a 401 error banner', async () => {
    const outcome = await runSessionBootstrap({
      ensureCsrf: async () => 'csrf-123',
      refreshSession: async () => {
        const err = new Error('Refresh session has expired');
        err.status = 401;
        err.code = 'REFRESH_TOKEN_EXPIRED';
        throw err;
      },
      setToken: () => {}
    });

    assert.equal(outcome.status, 'expired');
    assert.equal(outcome.user, null);
    assert.equal(outcome.connectionError, null);
  });

  it('distinguishes network/server failures from anonymous sessions', async () => {
    const outcome = await runSessionBootstrap({
      ensureCsrf: async () => 'csrf-123',
      refreshSession: async () => {
        const err = new Error('Unable to reach the backend service');
        err.status = 0;
        err.code = 'NETWORK_ERROR';
        throw err;
      },
      setToken: () => {}
    });

    assert.equal(outcome.status, 'network_error');
    assert.equal(outcome.user, null);
    assert.match(outcome.connectionError, /Unable to reach/);
  });

  it('deduplicates concurrent bootstrap calls (e.g. StrictMode double-mount) to a single refresh', async () => {
    let refreshCalls = 0;
    let storedToken = null;

    const deps = {
      ensureCsrf: async () => 'csrf-123',
      refreshSession: async () => {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return {
          data: {
            accessToken: 'jwt-abc',
            user: { employeeId: 'EMP001', role: 'FIELD_EMPLOYEE' }
          }
        };
      },
      setToken: (t) => {
        storedToken = t;
      }
    };

    const [first, second] = await Promise.all([
      runSessionBootstrap(deps),
      runSessionBootstrap(deps)
    ]);

    assert.equal(refreshCalls, 1);
    assert.equal(first.status, 'authenticated');
    assert.equal(second.status, 'authenticated');
    assert.equal(storedToken, 'jwt-abc');
  });
});
