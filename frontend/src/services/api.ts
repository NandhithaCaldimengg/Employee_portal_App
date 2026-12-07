import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const getAPI_BASE_URL = () => {
  return 'https://employee-react-main.onrender.com/api';
};

const API_BASE_URL = getAPI_BASE_URL();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000
});

export const BASE_URL = API_BASE_URL.replace('/api', '');

api.interceptors.request.use(async (config) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) { }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      try {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        // Navigation to login should be handled by components
      } catch (e) { }
    }
    return Promise.reject(error);
  }
);

export const mailAPI = {
  send: (data: any) => api.post('/mail/send', data),
};

export const authAPI: any = {
  login: (credentials: any) => api.post('/auth/login', credentials),
  forgotPassword: (data: any) => api.post('/auth/forgot-password', data),
  resetPassword: (data: any) => api.post('/auth/reset-password', data),
  verify: () => api.get('/auth/verify'),
  getAllUsers: () => api.get('/auth/users'),
  createUser: (data: any) => api.post('/auth/users', data),
  updateUser: (id: string, data: any) => api.put(`/auth/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/auth/users/${id}`),
};

authAPI.announcement = {
  getAll: async () => {
    const res = await api.get('/announcements');
    return res.data;
  },
  getActive: async () => {
    const res = await api.get('/announcements/active');
    return res;
  },
  create: async (data: any) => {
    const res = await api.post('/announcements', data);
    return res.data;
  },
  update: async (id: string, data: any) => {
    const res = await api.put(`/announcements/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    const res = await api.delete(`/announcements/${id}`);
    return res.data;
  }
};

export const employeeAPI = {
  getAllEmployees: (status?: string, all?: boolean) => api.get('/employees', { params: { status, all } }),
  getEmployeeById: (id: string) => api.get(`/employees/${id}`),
  getMyProfile: () => api.get('/employees/me'),
  createEmployee: (data: any) => api.post('/employees', data),
  updateEmployee: (id: string, data: any) => api.put(`/employees/${id}`, data),
  updateMyProfile: (data: any, config?: any) => api.put('/employees/me', data, config),
  deleteEmployee: (id: string) => api.delete(`/employees/${id}`),
  getTimesheetEmployees: () => api.get('/employees/timesheet/employees'),
};

export const hikvisionAPI = {
  getConnectionStatus: () => api.get('/hik/status'),
  testConnection: () => api.get('/hik/test-connection'),
  getAttendance: (params: any) => api.get('/hik/attendance-data', { params }),
  pullEvents: (data: any) => api.post('/hik/pull-events', data),
  saveAttendanceToDB: (data: any) => api.post('/attendance/save-hikvision-attendance', data),
  getDeviceInfo: () => api.get('/hik/device-info'),
  testSimple: (data: any) => api.post('/hik/test-simple', data),
  testAttendance: () => api.post('/hik/test-attendance'),
};

export const hikCentralAPI = {
  syncEmployees: () => api.post('/hik-employees/sync-employees'),
  getHikEmployees: (params: any) => api.get('/hik-employees/hik-employees', { params }),
  getHikEmployeeById: (personId: string) => api.get(`/hik-employees/hik-employees/${personId}`),
  getAttendanceReport: () => api.post('/hik-employees/attendance-report'),
  getHikAttendance: (params: any) => api.get('/hik-employees/hik-attendance', { params }),
  syncHikvisionAttendance: () => api.post('/hik-employees/sync-attendance'),
};

export const timesheetAPI = {
  saveTimesheet: (data: any) => api.post('/timesheets', data),
  getTimesheet: (params: any) => api.get('/timesheets', { params }),
  getMyTimesheets: () => api.get('/timesheets/my-timesheets'),
  getTimesheetById: (id: string) => api.get(`/timesheet-history/${id}`),
  updateTimesheetStatus: (id: string, status: any) => api.put(`/timesheet-history/${id}/status`, { status }),
  deleteTimesheet: (id: string) => api.delete(`/timesheets/${id}`),
  getAttendanceData: (params: any) => api.get('/attendance/my-week', { params }),
  getPermissionUsage: (params: any) => api.get('/timesheets/permissions/usage', { params }),
};

export const projectAPI = {
  getAllProjects: () => api.get('/projects'),
  createProject: (data: any) => api.post('/projects', data),
  updateProject: (id: string, data: any) => api.put(`/projects/${id}`, data),
  deleteProject: (id: string) => api.delete(`/projects/${id}`),
};

export const policyAPI = {
  list: () => api.get('/policies'),
  create: (data: any) => api.post('/policies', data),
  update: (id: string, data: any) => api.put(`/policies/${id}`, data),
  remove: (id: string) => api.delete(`/policies/${id}`),
};

export const leaveAPI = {
  apply: (data: any) => api.post('/leaves', data),
  applyMultipart: (data: any) => api.post('/leaves', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  myLeaves: () => api.get('/leaves/my'),
  myBalance: () => api.get('/leaves/my-balance'),
  getBalance: (params?: any) => api.get('/leaves/balance', params ? { params } : undefined),
  saveBalance: (data: any) => api.put('/leaves/balance/save', data),
  syncAllBalances: () => api.post('/leaves/balance/sync-all'),
  list: (params?: any) => api.get('/leaves', params ? { params } : undefined),
  getLedger: (employeeId: string, params?: any) => api.get(`/leaves/ledger/${employeeId}`, params ? { params } : undefined),
  runAllocation: (data: any) => api.post('/leaves/run-allocation', data),
  getAllocationHistory: () => api.get('/leaves/allocation-history'),
  updateStatus: (id: string, status: any, rejectionReason?: any) => api.put(`/leaves/${id}/status`, { status, rejectionReason }),
  update: (id: string, data: any) => api.put(`/leaves/${id}`, data),
  updateMultipart: (id: string, data: any) => api.put(`/leaves/${id}`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  remove: (id: string) => api.delete(`/leaves/${id}`),
  getPreviewSplit: (days: any, employeeId: any, leaveType: any, excludeLeaveId: any) => api.get('/leaves/preview-split', { params: { days, employeeId, leaveType, excludeLeaveId } }),
  downloadDocument: (documentUrl: string) => {
    const raw = typeof documentUrl === 'string' ? documentUrl.trim() : '';
    if (!raw) return Promise.reject(new Error('Invalid documentUrl'));
    const apiPath = raw.startsWith('/api/') ? raw.replace(/^\/api/, '') : raw;
    return api.get(apiPath, { responseType: 'blob' });
  },
  getPolicy: (employeeId: string) => api.get(`/leaves/policy/${employeeId}`),
  savePolicy: (employeeId: string, data: any) => api.put(`/leaves/policy/${employeeId}`, data),
  getMonthlyLedger: (employeeId: string, params?: any) => api.get(`/leaves/monthly-ledger/${employeeId}`, params ? { params } : undefined),
  getLedgerSummary: (year: any, month: any) => api.get('/leaves/ledger-summary', { params: { year, month } }),
  lockLedgerEntry: (id: string) => api.put(`/leaves/ledger/${id}/lock`),
  lockLedgerMonth: (year: any, month: any) => api.put('/leaves/ledger-lock-month', { year, month }),
  currentMonthEdit: (employeeId: string, data: any) => api.put(`/leaves/current-month-edit/${employeeId}`, data),
  getAdjustmentLogs: (employeeId: string, params?: any) => api.get(`/leaves/adjustment-logs/${employeeId}`, params ? { params } : undefined),
};

export const allocationAPI = {
  getAllAllocations: () => api.get('/allocations'),
  createAllocation: (data: any) => api.post('/allocations', data),
  updateAllocation: (id: string, data: any) => api.put(`/allocations/${id}`, data),
  deleteAllocation: (id: string) => api.delete(`/allocations/${id}`),
  getProjectCode: (projectName: string) => api.get(`/allocations/project-code/${encodeURIComponent(projectName)}`),
};

export const accessAPI = {
  getMyLogs: (params: any) => api.get('/access/my-logs', { params }),
  punch: (data: any) => api.post('/access/punch', data),
  getStats: (params: any) => api.get('/access/stats', { params }),
  getEmployeeLogs: (params: any) => api.get('/access/logs', { params }),
  getEmployees: () => api.get('/employees'),
  getHikvisionConnectionStatus: () => hikvisionAPI.getConnectionStatus(),
  pullHikvisionEvents: (data: any) => hikvisionAPI.pullEvents(data),
  getHikvisionAttendance: (params: any) => hikvisionAPI.getAttendance(params),
  syncHikvisionData: () => hikvisionAPI.pullEvents({}),
  getLocalAttendance: (params: any) => api.get('/attendance', { params }),
  createAttendanceRecord: (data: any) => api.post('/attendance', data),
  getAttendanceSummary: () => api.get('/attendance/summary'),
  testHikvisionConnection: () => hikvisionAPI.testConnection(),
};

export const attendanceAPI = {
  getAll: (params: any) => api.get('/attendance', { params }),
  create: (data: any) => api.post('/attendance', data),
  getSummary: (params?: any) => api.get('/attendance/summary', params ? { params } : undefined),
  getYearSummary: (employeeId: string, params: any) =>
    api.get(`/attendance/year-summary/${encodeURIComponent(employeeId)}`, { params }),
  saveYearSummary: (employeeId: string, data: any) => api.put(`/attendance/year-summary/${encodeURIComponent(employeeId)}`, data),
  regularize: (data: any) => api.post('/attendance/regularize', data),
  update: (id: string, data: any) => api.put(`/attendance/${id}`, data),
  remove: (id: string) => api.delete(`/attendance/${id}`),
  getHikvision: (params: any) => hikvisionAPI.getAttendance(params),
  syncHikvision: () => hikvisionAPI.pullEvents({}),
};

export const adminTimesheetAPI = {
  list: (params: any) => api.get('/admin-timesheet/list', { params }),
  approve: (id: string) => api.put(`/admin-timesheet/approve/${id}`),
  reject: (id: string, reason: any) => api.put(`/admin-timesheet/reject/${id}`, { reason }),
  summary: (params: any) => api.get('/admin-timesheet/summary', { params }),
};

export const specialPermissionAPI = {
  create: (formData: any) => api.post('/special-permissions', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  my: (params: any) => api.get('/special-permissions/my', { params }),
  list: (params: any) => api.get('/special-permissions/list', { params }),
  approve: (id: string) => api.put(`/special-permissions/approve/${id}`),
  reject: (id: string, reason: any) => api.put(`/special-permissions/reject/${id}`, { reason }),
};

export const attendanceApprovalAPI = {
  request: (data: any) => api.post('/attendance-approval/request', data),
  list: (params: any) => api.get('/attendance-approval/list', { params }),
  approve: (id: string) => api.put(`/attendance-approval/approve/${id}`),
  reject: (id: string, reason: any) => api.put(`/attendance-approval/reject/${id}`, { reason }),
};

export const teamAPI = {
  getLeaders: (type?: any) => api.get('/teams/leaders', type ? { params: { type } } : undefined),
  list: () => api.get('/teams'),
  getByCode: (teamCode: string) => api.get(`/teams/${encodeURIComponent(teamCode)}`),
  upsert: (data: any) => api.post('/teams', data),
  addMember: (teamCode: string, employeeId: string) => api.post(`/teams/${encodeURIComponent(teamCode)}/members`, { employeeId }),
  removeMember: (teamCode: string, employeeId: string) => api.delete(`/teams/${encodeURIComponent(teamCode)}/members/${encodeURIComponent(employeeId)}`),
};

export const internAPI = {
  getAll: () => api.get('/interns'),
  getById: (id: string) => api.get(`/interns/${id}`),
  search: (params: any) => api.get('/interns/search', { params }),
  create: (data: any) => api.post('/interns', data),
  update: (id: string, data: any) => api.put(`/interns/${id}`, data),
  remove: (id: string) => api.delete(`/interns/${id}`),
};

export const performanceAPI = {
  getMySelfAppraisals: () => api.get('/performance/self-appraisals/me'),
  getSelfAppraisalById: (id: string) => api.get(`/performance/self-appraisals/${id}`),
  getAppraisalById: (id: string) => api.get(`/performance/self-appraisals/${id}`),
  createSelfAppraisal: (data: any) => api.post('/performance/self-appraisals', data),
  updateSelfAppraisal: (id: string, data: any) => api.put(`/performance/self-appraisals/${id}`, data),
  deleteSelfAppraisal: (id: string) => api.delete(`/performance/self-appraisals/${id}`),
  getTeamAppraisals: () => api.get('/performance/team-appraisals'),
  updateTeamAppraisal: (id: string, data: any) => api.put(`/performance/team-appraisals/${id}`, data),
  saveManagerReview: (id: string, data: any) => api.put(`/performance/team-appraisals/${id}/review`, data),
  submitToReviewer: (id: string) => api.post(`/performance/team-appraisals/${id}/approve`),
  sendBackToEmployee: (id: string, data: any) => api.post(`/performance/team-appraisals/${id}/send-back`, data),
  getReviewerAppraisals: (params: any) => api.get('/performance/reviewer', { params }),
  updateReviewerAppraisal: (id: string, data: any) => api.put(`/performance/reviewer/${id}`, data),
  openReviewerAppraisal: (id: string) => api.post(`/performance/reviewer/${id}/open`),
  reviewerSubmitToDirector: (ids: any) => api.post('/performance/reviewer/submit-director', { ids }),
  getDirectorAppraisals: (params: any) => api.get('/performance/director', { params }),
  updateDirectorAppraisal: (id: string, data: any) => api.put(`/performance/director/${id}`, data),
  openDirectorAppraisal: (id: string) => api.post(`/performance/director/${id}/open`),
  directorApprove: (id: string) => api.post(`/performance/director/${id}/approve`),
  directorPushBack: (id: string, data: any) => api.post(`/performance/director/${id}/push-back`, data),
  directorReject: (id: string) => api.post(`/performance/director/${id}/reject`),
  directorRelease: (ids: any) => api.post('/performance/director/release', { ids }),
  revokeAppraisal: (id: string, reason: any) => api.post(`/performance/director/revoke/${id}`, { reason }),
  updatePromotion: (id: string, data: any) => api.post(`/performance/director/${id}/promotion`, data),
  getIncrementMatrix: (params: any) => api.get('/performance/increment-master', { params }),
  saveIncrementMatrix: (data: any) => api.post('/performance/increment-master', data),
  calculateIncrementFromMatrix: (data: any) => api.post('/performance/increment-master/calculate', data),
  getIncrementSummary: (params: any) => api.get('/performance/increment-summary', { params }),
  getAttributes: (designation: string) => api.get(`/performance/attributes/${designation}`),
  saveAttributes: (data: any) => api.post('/performance/attributes', data),
  saveBulkSubItem: (data: any) => api.post('/performance/attributes/bulk-subitem', data),
  getMasterAttributes: () => api.get('/performance/attributes/master'),
  addMasterAttribute: (data: any) => api.post('/performance/attributes/master/add', data),
  deleteMasterAttribute: (section: string, key: string) => api.delete(`/performance/attributes/master/${section}/${key}`),
  calculateIncrement: (data: any) => api.post('/performance/calculate-increment', data),
};

export const payrollAPI = {
  list: () => api.get('/payroll'),
  create: (data: any) => api.post('/payroll', data),
  update: (id: string, data: any) => api.put(`/payroll/${id}`, data),
  remove: (id: string) => api.delete(`/payroll/${id}`),
  getById: (id: string) => api.get(`/payroll/${id}`),
  getByEmployeeId: (employeeId: string) => api.get('/payroll').then(res => {
    const list = Array.isArray(res.data) ? res.data : [];
    const found = list.find(p => String(p.employeeId || '').toLowerCase() === String(employeeId || '').toLowerCase());
    return { data: found || null };
  }),
  getSnapshot: (fy: string, employeeId: string) => api.get(`/payroll/snapshot/${fy}/${employeeId}`),
  getSnapshotsList: (fy: string) => api.get(`/payroll/snapshot/${fy}`)
};

export const payrollHistoryAPI = {
  getSnapshot: (fy: string) => api.get(`/payroll/history/snapshot/${fy}`),
  getHistory: (employeeId: string, params: any) => api.get(`/payroll/history/${employeeId}`, { params }),
  update: (id: string, data: any) => api.put(`/payroll/history/${id}`, data),
  delete: (id: string) => api.delete(`/payroll/history/${id}`)
};

export const monthlyPayrollAPI = {
  save: (data: any) => api.post('/monthly-payroll/run', data),
  list: (params: any) => api.get('/monthly-payroll', { params }),
  getEmployeeHistory: (employeeId: string) => api.get(`/monthly-payroll/history/${employeeId}`),
  markEmailSent: (data: any) => api.put('/monthly-payroll/mark-email-sent', data),
  markPaid: (data: any) => api.put('/monthly-payroll/mark-paid', data),
  delete: (month: string) => api.delete(`/monthly-payroll/${month}`)
};

export const holidayAllowanceAPI = {
  saveBulk: (data: any) => api.post('/holiday-allowances/bulk-save', data),
  list: (params: any) => api.get('/holiday-allowances', { params }),
  getSummary: (params: any) => api.get('/holiday-allowances/summary', { params }),
};

export const regionalHolidayAPI = {
  list: () => api.get('/regional-holidays'),
  create: (data: any) => api.post('/regional-holidays', data),
  remove: (id: string) => api.delete(`/regional-holidays/${id}`)
};

export const officeHolidayAPI = {
  list: () => api.get('/office-holidays'),
  create: (data: any) => api.post('/office-holidays', data),
  remove: (id: string) => api.delete(`/office-holidays/${id}`)
};

export const loanAPI = {
  list: (params: any) => api.get('/loans', { params }),
  getById: (id: string) => api.get(`/loans/${id}`),
  create: (data: any) => api.post('/loans', data),
  update: (id: string, data: any) => api.put(`/loans/${id}`, data),
  delete: (id: string) => api.delete(`/loans/${id}`),
  togglePayment: (id: string) => api.patch(`/loans/${id}/payment`),
};

export const expenditureAPI = {
  healthCheck: () => api.get('/expenditure/health-check'),
  saveMonthlyRecord: (data: any) => api.post('/expenditure/save-monthly', data),
  updateRecord: (id: string, data: any) => api.put(`/expenditure/update/${id}`, data),
  getSummary: (params: any) => api.get('/expenditure/summary', { params }),
  getRecordById: (id: string) => api.get(`/expenditure/record/${id}`),
  deleteRecord: (id: string) => api.delete(`/expenditure/record/${id}`),
  getExpenseTypes: () => api.get('/expenditure/expense-types'),
  addExpenseType: (data: any) => api.post('/expenditure/expense-types', data),
};

export const exitFormalityAPI = {
  getAll: (params: any) => api.get('/exit-formalities', { params }),
  getPending: (params: any) => api.get('/exit-formalities/pending', { params }),
  getCompleted: (params: any) => api.get('/exit-formalities/completed', { params }),
  getDrafts: (params: any) => api.get('/exit-formalities/drafts', { params }),
  getMyExit: () => api.get('/exit-formalities/me'),
  getExitById: (id: string) => api.get(`/exit-formalities/${id}`),
  createExit: (data: any) => api.post('/exit-formalities', data),
  updateExit: (id: string, data: any) => api.put(`/exit-formalities/${id}`, data),
  submitExit: (id: string) => api.post(`/exit-formalities/${id}/submit`),
  getClearance: (id: string) => api.get(`/exit-formalities/${id}/clearance`),
  updateClearance: (id: string, department: string, status: string, remarks: string) => api.put(`/exit-formalities/${id}/clearance/${department}`, { status, remarks }),
  reject: (id: string, reason: string) => api.post(`/exit-formalities/${id}/reject`, { reason }),
  managerApprove: (id: string) => api.post(`/exit-formalities/${id}/manager-approve`),
  approve: (id: string) => api.post(`/exit-formalities/${id}/approve`),
  hrApprove: (id: string) => api.post(`/exit-formalities/${id}/hr-approve`),
  cancel: (id: string) => api.post(`/exit-formalities/${id}/cancel`),
  remove: (id: string) => api.delete(`/exit-formalities/${id}`),
};

export const compensationAPI = {
  getAll: () => api.get('/compensation'),
  getById: (id: string) => api.get(`/compensation/${id}`),
  create: (data: any) => api.post('/compensation', data),
  update: (id: string, data: any) => api.put(`/compensation/${id}`, data),
  delete: (id: string) => api.delete(`/compensation/${id}`),
};

export const insuranceAPI = {
  getAll: () => api.get('/insurance'),
  create: (data: any) => api.post('/insurance', data),
  update: (id: string, data: any) => api.put(`/insurance/${id}`, data),
  delete: (id: string) => api.delete(`/insurance/${id}`),
};

export const insuranceClaimAPI = {
  getAll: () => api.get('/insurance-claims'),
  create: (data: any) => api.post('/insurance-claims', data),
  update: (id: string, data: any) => api.put(`/insurance-claims/${id}`, data),
  delete: (id: string) => api.delete(`/insurance-claims/${id}`),
};

export const marriageAllowanceAPI = {
  list: (params: any) => api.get('/marriage-allowances', { params }),
  getById: (id: string) => api.get(`/marriage-allowances/${id}`),
  create: (formData: any) => api.post('/marriage-allowances', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id: string, formData: any) => api.put(`/marriage-allowances/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id: string) => api.delete(`/marriage-allowances/${id}`)
};

export const promotionAPI = {
  promoteEmployee: (data: any) => api.post('/promoteEmployee', data),
  getPromotionHistory: (params?: any) => api.get('/promotionHistory', params ? { params } : undefined),
  getPromotionRequests: (params?: any) => api.get('/promotionRequests', params ? { params } : undefined),
  approvePromotionRequest: (id: string) => api.put(`/promotionRequests/${id}/approve`),
  rejectPromotionRequest: (id: string, reason: string) => api.put(`/promotionRequests/${id}/reject`, { reason }),
  getMyLatestApprovedPromotion: () => api.get('/promotionHistory/me/latest', { params: { status: 'Approved' } }),
};

export const supportAPI = {
  createTicket: (formData: any) => api.post('/support/tickets', formData),
  getMyTickets: () => api.get('/support/tickets/my'),
  getAllTickets: (params?: any) => api.get('/support/tickets/all', params ? { params } : undefined),
  getTicketById: (id: string) => api.get(`/support/tickets/${id}`),
  updateStatus: (id: string, data: any) => api.put(`/support/tickets/${id}/status`, data),
  addComment: (id: string, data: any) => api.post(`/support/tickets/${id}/comments`, data),
  getDashboardStats: () => api.get('/support/dashboard-stats'),
};

export const notificationAPI = {
  getAll: () => api.get('/notifications'),
  markAsRead: (id: string) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
  delete: (id: string) => api.delete(`/notifications/${id}`)
};

export const celebrationAPI = {
  getCalendar: (params: any) => api.get('/celebrations/calendar', { params }),
  getWishStats: (params: any) => api.get('/celebrations/stats', { params }),
  sendWish: (data: any) => api.post('/celebrations/wish', data),
  updateWish: (id: string, data: any) => api.put(`/celebrations/wish/${id}`, data),
  deleteWish: (id: string) => api.delete(`/celebrations/wish/${id}`),
  replyWish: (wishId: string, data: any) => api.post(`/celebrations/wish/${wishId}/reply`, data),
};

export const performancePayAPI = {
  getAll: (params?: any) => api.get('/performance-pay', params ? { params } : undefined),
  create: (data: any) => api.post('/performance-pay', data),
  update: (id: string, data: any) => api.put(`/performance-pay/${id}`, data),
  remove: (id: string) => api.delete(`/performance-pay/${id}`),
  approve: (ids: any) => api.post('/performance-pay/approve', { ids }),
  generateLetter: (ids: any) => api.post('/performance-pay/generate-letter', { ids }),
  credit: (ids: any) => api.post('/performance-pay/credit', { ids }),
  getPendingPayroll: () => api.get('/performance-pay/pending-payroll'),
};

export const conferenceBookingAPI = {
  getAll: () => api.get('/conference-bookings'),
  create: (data: any) => api.post('/conference-bookings', data),
  updateStatus: (id: string, data: any) => api.put(`/conference-bookings/${id}/status`, data),
  block: (data: any) => api.post('/conference-bookings/block', data),
  delete: (id: string) => api.delete(`/conference-bookings/${id}`),
};

export const assetAPI = {
  getAllAssets: () => api.get('/assets'),
  getTickets: () => api.get('/assets/tickets'),
  getRequests: () => api.get('/assets/requests'),
  getMaintenance: () => api.get('/assets/maintenance'),
  createAsset: (data: any) => api.post('/assets', data),
  allocate: (data: any) => api.post('/assets/allocate', data),
  deallocate: (data: any) => api.post('/assets/deallocate', data),
  createRequest: (data: any) => api.post('/assets/requests', data),
  updateRequestStatus: (id: string, status: string) => api.put(`/assets/requests/${id}/status`, { status }),
  createTicket: (data: any) => api.post('/assets/tickets', data),
  resolveTicket: (id: string, data: any) => api.put(`/assets/tickets/${id}/resolve`, data),
  createMaintenance: (data: any) => api.post('/assets/maintenance', data),
};

export const extensionAPI = {
  getPublic: () => api.get('/extensions/public'),
  getAll: () => api.get('/extensions'),
  create: (data: any) => api.post('/extensions', data),
  update: (id: string, data: any) => api.put(`/extensions/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch(`/extensions/${id}/status`, { status }),
  delete: (id: string) => api.delete(`/extensions/${id}`)
};

export const documentTemplateAPI = {
  getTemplates: () => api.get('/document-templates/templates'),
  createTemplate: (data: any) => api.post('/document-templates/templates', data),
  getDirectorProfile: () => api.get('/document-templates/director-profile'),
  updateDirectorProfile: (data: any) => api.post('/document-templates/director-profile', data),
  createDocument: (data: any) => api.post('/document-templates/documents', data),
  updateDocument: (id: string, data: any) => api.put(`/document-templates/documents/${id}`, data),
  submitDocument: (id: string) => api.post(`/document-templates/documents/${id}/submit`),
  approveDocument: (id: string) => api.post(`/document-templates/documents/${id}/approve`),
  rejectDocument: (id: string, data: any) => api.post(`/document-templates/documents/${id}/reject`, data),
  logAction: (id: string, data: any) => api.post(`/document-templates/documents/${id}/log-action`, data),
  getDocuments: (params?: any) => api.get('/document-templates/documents', { params }),
  getDocumentById: (id: string) => api.get(`/document-templates/documents/${id}`),
  archiveDocument: (id: string) => api.delete(`/document-templates/documents/${id}`)
};

export type Announcement = any;
export default api;
