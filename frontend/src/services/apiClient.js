import axios from 'axios';
import { frontendEnv } from '../config/env.js';

export const apiClient = axios.create({
  baseURL: frontendEnv.apiBaseUrl,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const normalizedError = {
      status: error.response?.status || 0,
      code: error.response?.data?.error?.code || 'NETWORK_ERROR',
      message:
        error.response?.data?.error?.message ||
        error.message ||
        'Unable to reach the backend service'
    };
    return Promise.reject(normalizedError);
  }
);
