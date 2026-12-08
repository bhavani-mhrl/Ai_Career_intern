const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

export const API_BASE = configuredApiUrl
  ? (/^https?:\/\//i.test(configuredApiUrl) ? configuredApiUrl : `https://${configuredApiUrl}`).replace(/\/+$/, '')
  : 'http://127.0.0.1:8000';
