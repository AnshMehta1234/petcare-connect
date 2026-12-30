import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ========== Auth ==========
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  getAllUsers: (roleFilter) => api.get('/auth/', { params: { role_filter: roleFilter } }),
};

// ========== Pets ==========
export const petsAPI = {
  list: () => api.get('/pets'),
  get: (id) => api.get(`/pets/${id}`),
  create: (data) => api.post('/pets', data),
  update: (id, data) => api.put(`/pets/${id}`, data),
  delete: (id) => api.delete(`/pets/${id}`),
};

// ========== Appointments ==========
export const appointmentsAPI = {
  list: (statusFilter) => api.get('/appointments', { params: { status_filter: statusFilter } }),
  get: (id) => api.get(`/appointments/${id}`),
  create: (data) => api.post('/appointments', data),
  update: (id, data) => api.put(`/appointments/${id}`, data),
  getVets: (onlyVerified = true) => api.get('/appointments/vets', { params: { only_verified: onlyVerified } }),
  getVet: (id) => api.get(`/appointments/vets/${id}`),
  updateVet: (id, data) => api.put(`/appointments/vets/${id}`, data),
  getMyVetProfile: () => api.get('/appointments/vets/me'),
};

// ========== Payments ==========
export const paymentsAPI = {
  listInvoices: (statusFilter) => api.get('/payments/invoices', { params: { status_filter: statusFilter } }),
  getInvoice: (id) => api.get(`/payments/invoices/${id}`),
  payInvoice: (id, data) => api.post(`/payments/invoices/${id}/pay`, data),
};

// ========== Medical Records ==========
export const medicalRecordsAPI = {
  list: (petId) => api.get('/medical-records', { params: { pet_id: petId } }),
  get: (id) => api.get(`/medical-records/${id}`),
  create: (data) => api.post('/medical-records', data),
  update: (id, data) => api.put(`/medical-records/${id}`, data),
  delete: (id) => api.delete(`/medical-records/${id}`),
};

// ========== Messages ==========
export const messagesAPI = {
  getContacts: () => api.get('/messages/contacts'),
  getThread: (userId) => api.get(`/messages/thread/${userId}`),
  send: (data) => api.post('/messages', data),
  deleteThread: (userId) => api.delete(`/messages/thread/${userId}`),
};

// ========== Notifications ==========
export const notificationsAPI = {
  list: () => api.get('/notifications'),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

// ========== GPS Location ==========
export const locationAPI = {
  updateVetLocation: (data) => api.put('/location/update', data),
  getVetLocation: (vetId) => api.get(`/location/vet/${vetId}`),
  clearLocation: () => api.delete('/location/clear'),
};

// ========== Analytics ==========
export const analyticsAPI = {
  getDashboard: (role) => api.get(`/analytics/${role}`),
};

// ========== Uploads ==========
export const uploadsAPI = {
  uploadPetPhoto: (petId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/uploads/pet-photo/${petId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadMedicalAttachment: (recordId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/uploads/medical-attachment/${recordId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default api;
