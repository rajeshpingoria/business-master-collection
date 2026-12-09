import { useCallback, useEffect, useState } from 'react';
import { apiClient, ensureCsrfToken, setAccessToken } from '../../services/apiClient.js';
import { AuthContext } from './useAuth.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        await ensureCsrfToken();
        const res = await apiClient.post('/auth/refresh');
        if (!active) return;
        setAccessToken(res?.data?.accessToken || null);
        setUser(res?.data?.user || null);
      } catch {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
      } finally {
        if (active) setInitializing(false);
      }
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
    return res?.data?.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await ensureCsrfToken();
      await apiClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        isAuthenticated: Boolean(user),
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
