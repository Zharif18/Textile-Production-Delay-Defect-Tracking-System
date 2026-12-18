import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE_URL = !rawApiUrl
  ? '/api/v1'
  : rawApiUrl.endsWith('/api/v1')
    ? rawApiUrl
    : `${rawApiUrl}/api/v1`;
export const UPLOADS_BASE_URL = (import.meta.env.VITE_UPLOADS_BASE_URL || '').trim().replace(/\/+$/, '');

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('loom_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message || error.message || 'An unexpected error occurred';
    const fieldErrors = error.response?.data?.errors || [];
    return Promise.reject({
      status: error.response?.status,
      message,
      fieldErrors,
    });
  }
);

export default apiClient;
