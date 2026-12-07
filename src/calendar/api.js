import { handleUnauthorized } from '../auth';

export const CALENDAR_API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export async function calendarRequest(path, options = {}) {
  const token = localStorage.getItem('career-academy-token');
  if (!token) throw new Error('Sign in again to use your calendar.');
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${CALENDAR_API_BASE}${path}`, { ...options, headers });
  handleUnauthorized(response);
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(data?.detail || 'Calendar request failed.');
  return data;
}

export async function saveCalendarActivity(activity) {
  return calendarRequest('/api/calendar/activities', {
    method: 'POST',
    body: JSON.stringify(activity),
  });
}

export function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function localDateTimeValue(date) {
  return `${localDateKey(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function dateFromKey(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}
