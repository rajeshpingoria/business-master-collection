import { useCallback, useEffect, useState } from 'react';
import {
  apiClient,
  ensureCsrfToken,
  refreshAuthSession,
  setAccessToken
} from '../../services/apiClient.js';
import { runSessionBootstrap } from './sessionBootstrap.js';
import { AuthContext } from './useAuth.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionStatus, setSessionStatus] = useState('initializing');
  const [connectionError, setConnectionError] = useState(null);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const outcome = await runSessionBootstrap({
        ensureCsrf: ensureCsrfToken,
        refreshSession: refreshAuthSession,
        setToken: setAccessToken
      });

      if (!active) return;
      setUser(outcome.user);
      setSessionStatus(outcome.status);
      setConnectionError(outcome.connectionError);
      setInitializing(false);
    }

    bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async ({ identifier, password, rememberMe }) => {
    await ensureCsrfToken();
    const res = await apiClient.post('/auth/login', {
      identifier,
      password,
      rememberMe
    });
    setAccessToken(res?.data?.accessToken || null);
    setUser(res?.data?.user || null);
    setSessionStatus('authenticated');
    setConnectionError(null);
    return res?.data?.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await ensureCsrfToken();
      await apiClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
      setSessionStatus('anonymous');
      setConnectionError(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        sessionStatus,
        connectionError,
        isAuthenticated: Boolean(user),
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
