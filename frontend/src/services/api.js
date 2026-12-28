// VITE_ values are public. Keep MongoDB credentials and JWT secrets in the backend.
const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
// Production can use an explicit API URL or a same-origin /api reverse proxy.
const API_URL = configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:5000' : '');

async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      credentials: 'include',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(10000)])
        : AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error('Unable to reach the server. Please try again.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'The request could not be completed.');
    error.status = response.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

export const registerAccount = (account) => apiRequest('/api/auth/register', { method: 'POST', body: account });
export const loginAccount = (credentials) => apiRequest('/api/auth/login', { method: 'POST', body: credentials });
export const getCurrentUser = (signal) => apiRequest('/api/auth/me', { signal });
export const logoutAccount = () => apiRequest('/api/auth/logout', { method: 'POST', body: {} });
export const submitTuitionRequest = (tuition) => apiRequest('/api/tuitions', { method: 'POST', body: tuition });
export const getMyTuitionRequests = (signal) => apiRequest('/api/tuitions/my-requests', { signal });
export const getTuitionRequest = (id, signal) => apiRequest(`/api/tuitions/${encodeURIComponent(id)}`, { signal });
export const getAdminTuitionRequests = (signal) => apiRequest('/api/tuitions/admin/requests', { signal });
export const getAdminTuitionRequest = (id, signal) => apiRequest(`/api/tuitions/admin/requests/${encodeURIComponent(id)}`, { signal });
export const editTuitionRequest = (id, changes) => apiRequest(`/api/tuitions/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
export const withdrawTuitionRequest = (id) => apiRequest(`/api/tuitions/${encodeURIComponent(id)}/withdraw`, { method: 'PATCH', body: {} });
export const approveTuitionRequest = (id) => apiRequest(`/api/tuitions/admin/requests/${encodeURIComponent(id)}/approve`, { method: 'PATCH', body: {} });
export const rejectTuitionRequest = (id) => apiRequest(`/api/tuitions/admin/requests/${encodeURIComponent(id)}/reject`, { method: 'PATCH', body: {} });
export const closeTuitionListing = (id) => apiRequest(`/api/tuitions/admin/requests/${encodeURIComponent(id)}/close`, { method: 'PATCH', body: {} });
export const getTutorDirectory = (signal) => apiRequest('/api/tuitions/directory', { signal });
export const getTutorTuitionDetails = (id, signal) => apiRequest(`/api/tuitions/directory/${encodeURIComponent(id)}`, { signal });
export const submitApplication = (application) => apiRequest('/api/applications', { method: 'POST', body: application });
export const getMyApplications = (signal) => apiRequest('/api/applications/my-applications', { signal });
export const getTuitionApplicants = (tuitionId, signal) => apiRequest(`/api/applications/admin/tuition/${encodeURIComponent(tuitionId)}`, { signal });
export const selectTutor = (applicationId) => apiRequest(`/api/applications/admin/${encodeURIComponent(applicationId)}/select`, { method: 'PATCH', body: {} });
export const getMyNotifications = (signal) => apiRequest('/api/notifications', { signal });
export const markNotificationRead = (id) => apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: {} });

export async function checkBackend() {
  // Stop waiting after five seconds if the backend cannot respond.
  const response = await fetch(`${API_URL}/`, {
    credentials: 'include',
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Backend returned HTTP ${response.status}`);
  }

  return response.text();
}
