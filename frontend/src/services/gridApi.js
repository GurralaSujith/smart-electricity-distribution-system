import api from './api';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const areasApi = {
  list: (params) => api.get('/areas', { params }).then((r) => r.data),
  getById: (id) => api.get(`/areas/${id}`).then((r) => r.data),
  create: (payload) => api.post('/areas', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/areas/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/areas/${id}`).then((r) => r.data),
};

export const electricityApi = {
  getSummary: () => api.get('/electricity/summary').then((r) => r.data),
  getReadings: (params) => api.get('/electricity/readings', { params }).then((r) => r.data),
  recordReading: (payload) => api.post('/electricity/readings', payload).then((r) => r.data),
};

export const distributionApi = {
  calculate: (payload) => api.post('/distribution/calculate', payload).then((r) => r.data),
  history: (params) => api.get('/distribution/history', { params }).then((r) => r.data),
  latest: () => api.get('/distribution/latest').then((r) => r.data),
  resetDemo: () => api.post('/distribution/reset-demo').then((r) => r.data),
};

export const alertsApi = {
  list: (params) => api.get('/alerts', { params }).then((r) => r.data),
  updateStatus: (id, status) => api.put(`/alerts/${id}`, { status }).then((r) => r.data),
};

export const analyticsApi = {
  overview: (params) => api.get('/analytics/overview', { params }).then((r) => r.data),
  consumption: (params) => api.get('/analytics/consumption', { params }).then((r) => r.data),
  distribution: (params) => api.get('/analytics/distribution', { params }).then((r) => r.data),
};
