const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Server error codes → messages a parent can act on.
const FRIENDLY = {
  INVALID_CREDENTIALS: 'That login and password don’t match. Please try again.',
  TOO_MANY_ATTEMPTS: 'Too many attempts. Please wait 15 minutes and try again.',
  LOGIN_REQUIRED: 'Please log in to continue.',
  SESSION_EXPIRED: 'Your session has expired. Please log in again.',
  NOT_ALLOWED: 'Your account doesn’t have access to this.',
};

export function getUser() {
  try { return JSON.parse(localStorage.getItem('lansa_user') || 'null'); } catch { return null; }
}
export function saveSession({ accessToken, user }) {
  localStorage.setItem('lansa_token', accessToken);
  localStorage.setItem('lansa_user', JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem('lansa_token');
  localStorage.removeItem('lansa_user');
}

export async function api(path, options = {}) {
  const token = localStorage.getItem('lansa_token');
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error('Can’t reach the academy server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) clearSession();
    const raw = Array.isArray(data.message) ? data.message[0] : data.message;
    const err = new Error(FRIENDLY[raw] || raw || 'Something went wrong. Please try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}

const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body ?? {}) });
const patch = (path, body) => api(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
const put = (path, body) => api(path, { method: 'PUT', body: JSON.stringify(body ?? {}) });
const del = (path) => api(path, { method: 'DELETE' });

// Accounts
export const login = (identifier, password) => post('/auth/login', { identifier, password });
export const authConfig = () => api('/auth/config');
export const changePassword = (currentPassword, newPassword) => post('/auth/password/change', { currentPassword, newPassword });
export const me = () => api('/auth/me');
export const requestOtp = (phone, purpose) => post('/auth/otp/request', { phone, purpose });
export const otpLogin = (phone, code) => post('/auth/otp/login', { phone, code });
export const resetPassword = (phone, code, password) => post('/auth/password/reset', { phone, code, password });

// Joining: enquiry first, then a private enrolment link once the academy approves
export const submitEnquiry = (body) => post('/enquiries', body);
export const fetchInvite = (token) => api(`/enrol/${encodeURIComponent(token)}`);
export const enrol = (token, body) => post(`/enrol/${encodeURIComponent(token)}`, body);

// Plans & payments
export const fetchPlans = () => api('/plans');
export const changePlan = (planId) => post('/membership/plan', { planId });
export const claimPayment = (feeId, reference) => post('/payments/claim', { feeId, reference });

// Super Admin
export const admin = {
  coaches: () => api('/admin/coaches'),
  createCoach: (body) => post('/admin/coaches', body),
  updateCoach: (id, body) => patch(`/admin/coaches/${id}`, body),
  removeCoach: (id) => del(`/admin/coaches/${id}`),
  settings: () => api('/admin/settings'),
  saveSettings: (body) => put('/admin/settings', body),
  summary: () => api('/admin/summary'),
  enquiries: (group) => api(`/admin/enquiries?group=${group}`),
  createEnquiry: (body) => post('/admin/enquiries', body),
  updateEnquiry: (id, body) => patch(`/admin/enquiries/${id}`, body),
  approveEnquiry: (id, body) => post(`/admin/enquiries/${id}/approve`, body),
  enrolEnquiry: (id, body) => post(`/admin/enquiries/${id}/enrol`, body),
  resetPlayerPassword: (userId) => post(`/admin/players/${userId}/reset-password`),
  players: (left) => api(`/admin/players${left ? '?left=1' : ''}`),
  updatePlayer: (id, body) => patch(`/admin/players/${id}`, body),
  movePlayerUp: (id, move) => post(`/admin/players/${id}/move-up`, { move }),
  playerLeft: (id, cancelFees) => post(`/admin/players/${id}/leave`, { cancelFees }),
  playerRejoined: (id) => post(`/admin/players/${id}/rejoin`),
  erasePlayer: (id, name) => post(`/admin/players/${id}/erase`, { name }),
  removeEnquiry: (id) => del(`/admin/enquiries/${id}`),
  undoPaid: (id) => post(`/admin/fees/${id}/undo-paid`),
  rejectReference: (id) => post(`/admin/fees/${id}/reject-reference`),
  registrations: (status) => api(`/admin/registrations?status=${status}`),
  confirm: (id, body) => post(`/admin/registrations/${id}/confirm`, body),
  fees: (status) => api(`/admin/fees${status ? `?status=${status}` : ''}`),
  markPaid: (id, body) => post(`/admin/fees/${id}/mark-paid`, body),
  plans: () => api('/admin/plans'),
  createPlan: (body) => post('/admin/plans', body),
  updatePlan: (id, body) => patch(`/admin/plans/${id}`, body),
  staff: () => api('/admin/staff'),
  createStaff: (body) => post('/admin/staff', body),
  updateStaff: (id, body) => patch(`/admin/staff/${id}`, body),
  resetStaffPassword: (id) => post(`/admin/staff/${id}/reset-password`),
};

// Public details shown on the website
export const fetchSettings = () => api('/settings');
export const fetchCoaches = () => api('/coaches').then((list) => list.map((c) => ({ ...c, photo: c.photo && `${BASE}${c.photo}` })));
export const fetchMatches = () => api('/dashboard/matches');
export const fetchGallery = () => api('/dashboard/gallery');

// Coach tools (coaches, head coach, admin)
export const coach = {
  profile: () => api('/coach/profile'),
  saveProfile: (body) => put('/coach/profile', body),
  scope: () => api('/coach/scope'),
  players: (category) => api(`/coach/players${category ? `?category=${category}` : ''}`),
  player: (id) => api(`/coach/players/${id}`),
  attendance: (category, date) => api(`/coach/attendance?category=${category}&date=${date}`),
  saveAttendance: (body) => put('/coach/attendance', body),
  addMarks: (body) => post('/coach/marks', body),
  removeMarks: (id) => del(`/coach/marks/${id}`),
  addReview: (body) => post('/coach/reviews', body),
  removeReview: (id) => del(`/coach/reviews/${id}`),
  coaches: () => api('/coach/coaches'),
  setCategories: (id, categories) => patch(`/coach/coaches/${id}`, { categories }),
  createMatch: (body) => post('/matches', body),
  updateMatch: (id, body) => patch(`/matches/${id}`, body),
  removeMatch: (id) => del(`/matches/${id}`),
  match: (id) => api(`/matches/${id}`),
  saveResult: (id, body) => put(`/matches/${id}/result`, body),
  uploadConfig: () => api('/gallery/upload-config'),
  addPhoto: (body) => post('/gallery', body),
  removePhoto: (id) => del(`/gallery/${id}`),
  albums: () => api('/gallery/albums'),
  createAlbum: (body) => post('/gallery/albums', body),
  updateAlbum: (id, body) => patch(`/gallery/albums/${id}`, body),
  deleteAlbum: (id) => del(`/gallery/albums/${id}`),
};
