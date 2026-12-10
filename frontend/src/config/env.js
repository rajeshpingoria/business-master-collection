const defaultApiBaseUrl = import.meta.env.PROD ? '/api/v1' : 'http://localhost:5000/api/v1';

export const frontendEnv = Object.freeze({
  appName: import.meta.env.VITE_APP_NAME || 'Business Master Collection',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl
});
