import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';

export function useSystemHealth() {
  const [state, setState] = useState({
    loading: true,
    apiStatus: 'CHECKING',
    dbConfigured: false,
    dbConnected: false,
    message: '',
    checkedAt: null
  });

  const checkHealth = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const response = await apiClient.get('/health/ready');
      const data = response?.data;
      setState({
        loading: false,
        apiStatus: data?.status || 'READY',
        dbConfigured: Boolean(data?.checks?.database?.configured),
        dbConnected: Boolean(data?.checks?.database?.connected),
        message: response?.message || 'Service is ready',
        checkedAt: response?.meta?.timestamp || new Date().toISOString()
      });
    } catch (err) {
      setState({
        loading: false,
        apiStatus: 'UNREACHABLE',
        dbConfigured: false,
        dbConnected: false,
        message: err.message || 'Backend API offline',
        checkedAt: new Date().toISOString()
      });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return { ...state, refresh: checkHealth };
}
