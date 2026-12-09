let inFlightBootstrapPromise = null;

export function resetBootstrapLockForTesting() {
  inFlightBootstrapPromise = null;
}

/**
 * Restores an authenticated session on app startup using a shared single-flight lock
 * so React StrictMode double-mounts never trigger duplicate refresh requests.
 * Distinguishes anonymous/expired sessions (401/403) from network/server outages.
 */
export async function runSessionBootstrap({ ensureCsrf, refreshSession, setToken }) {
  if (inFlightBootstrapPromise) {
    return inFlightBootstrapPromise;
  }

  inFlightBootstrapPromise = (async () => {
    try {
      await ensureCsrf();
      const res = await refreshSession();
      const accessToken = res?.data?.accessToken || null;
      const user = res?.data?.user || null;

      if (accessToken && user) {
        setToken(accessToken);
        return {
          status: 'authenticated',
          user,
          connectionError: null
        };
      }

      setToken(null);
      return {
        status: 'anonymous',
        user: null,
        connectionError: null
      };
    } catch (error) {
      setToken(null);
      const httpStatus = error?.status || 0;
      const errorCode = error?.code || 'NETWORK_ERROR';

      if (httpStatus === 401 || httpStatus === 403) {
        const isExpired =
          errorCode === 'REFRESH_TOKEN_EXPIRED' || errorCode === 'TOKEN_REUSE_DETECTED';
        return {
          status: isExpired ? 'expired' : 'anonymous',
          user: null,
          connectionError: null
        };
      }

      return {
        status: 'network_error',
        user: null,
        connectionError:
          error?.message || 'Unable to reach authentication service. Please check your connection.'
      };
    } finally {
      inFlightBootstrapPromise = null;
    }
  })();

  return inFlightBootstrapPromise;
}
