export function handleUnauthorized(response) {
  if (response.status !== 401) return;

  localStorage.removeItem('career-academy-token');
  localStorage.removeItem('career-academy-user');
  if (window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}
