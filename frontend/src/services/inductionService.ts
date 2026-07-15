import api, { BASE_URL } from './api';

export const inductionService = {
  // Config
  getConfig: () => api.get('/induction/config'),
  saveConfig: (data: any) => api.post('/induction/config', data),

  // Documents
  getDocuments: () => api.get('/induction/documents'),
  uploadDocument: (formData: any) => api.post('/induction/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  updateDocument: (id: string, formData: any) => api.put(`/induction/documents/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  deleteDocument: (id: string) => api.delete(`/induction/documents/${id}`),

  // Assessment
  getAssessment: () => api.get('/induction/assessment'),
  saveAssessment: (data: any) => api.post('/induction/assessment', data),

  // Progress
  getMyProgress: () => api.get('/induction/progress/me'),
  recordAction: (actionType: string, data: any) => api.post('/induction/progress/action', { actionType, data }),
  getAllProgress: () => api.get('/induction/progress/all'),
  verifyProgress: (userId: string) => api.put(`/induction/progress/verify/${userId}`),
  sendReminder: (userId: string) => api.post(`/induction/remind/${userId}`)
};

export { BASE_URL };
