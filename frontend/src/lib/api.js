const TOKEN_KEY = 'ticketvault_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined
  });

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON */
  }

  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.code, data?.error?.message || res.statusText);
  }
  return data;
}

export const api = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, auth: false }),

  listEvents: () => request('/api/events'),
  searchEvents: (params) => request(`/api/events/search?${new URLSearchParams(params)}`),
  createEvent: (payload) => request('/api/events', { method: 'POST', body: payload }),
  updateEvent: (id, payload) => request(`/api/events/${id}`, { method: 'PUT', body: payload }),
  deleteEvent: (id) => request(`/api/events/${id}`, { method: 'DELETE' }),
  addSeats: (id, seats) => request(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } }),

  book: (eventId, tickets) => request(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets } }),
  myBookings: () => request('/api/bookings/me'),
  cancelBooking: (id) => request(`/api/bookings/${id}/cancel`, { method: 'POST' })
};