import apiClient from './client';

export const authApi = {
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  signup: (payload) => apiClient.post('/auth/signup', payload).then((r) => r.data),
  logout: () => apiClient.post('/auth/logout').then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
};

export const ordersApi = {
  list: (params) => apiClient.get('/orders', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/orders/${id}`).then((r) => r.data),
  create: (payload) => apiClient.post('/orders', payload).then((r) => r.data),
  update: (id, payload) => apiClient.patch(`/orders/${id}`, payload).then((r) => r.data),
  cancel: (id) => apiClient.delete(`/orders/${id}`).then((r) => r.data),
  recordStageProgress: (stageId, payload) =>
    apiClient.patch(`/stages/${stageId}/progress`, payload).then((r) => r.data),
  logDefect: (orderId, formData) =>
    apiClient
      .post(`/orders/${orderId}/defects`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  recordDelay: (orderId, payload) =>
    apiClient.post(`/orders/${orderId}/delays`, payload).then((r) => r.data),
};

export const defectsApi = {
  list: (params) => apiClient.get('/defects', { params }).then((r) => r.data),
  update: (id, payload) => apiClient.patch(`/defects/${id}`, payload).then((r) => r.data),
};

export const analyticsApi = {
  summary: (params) => apiClient.get('/analytics/summary', { params }).then((r) => r.data),
  report: (params) => apiClient.get('/reports/production', { params }).then((r) => r.data),
  exportCsv: (params) =>
    apiClient
      .get('/reports/production', {
        params: { ...params, format: 'csv' },
        responseType: 'blob',
      })
      .then((r) => r.data),
};

export const adminApi = {
  listUsers: (params) => apiClient.get('/admin/users', { params }).then((r) => r.data),
  createUser: (payload) => apiClient.post('/admin/users', payload).then((r) => r.data),
  updateUser: (id, payload) => apiClient.patch(`/admin/users/${id}`, payload).then((r) => r.data),
};
