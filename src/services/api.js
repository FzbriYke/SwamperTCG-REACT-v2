const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://swampertcg-backend-1.onrender.com')
  .replace(/\/+$/, '');

function tokenIsExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Number.isFinite(payload.exp) && payload.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const token = localStorage.getItem('swamper_token');
  if (token && tokenIsExpired(token)) {
    localStorage.removeItem('swamper_token');
    localStorage.removeItem('swamper_session');
    window.dispatchEvent(new Event('swamper:auth-expired'));
  }
  const activeToken = localStorage.getItem('swamper_token');
  if (activeToken) headers.set('Authorization', `Bearer ${activeToken}`);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      body: options.body !== undefined && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Revisa la conexión y la configuración CORS.');
  }

  if (response.status === 204) return null;

  const responseText = await response.text();
  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && activeToken) {
      localStorage.removeItem('swamper_token');
      localStorage.removeItem('swamper_session');
      window.dispatchEvent(new Event('swamper:auth-expired'));
    }
    const message = data?.detail || data?.message || data?.error || data?.title;
    throw new Error(message || `La solicitud falló (${response.status}).`);
  }

  return data;
}

export function getEmbeddedItems(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.content)) return data.content;
  const embedded = data?._embedded;
  if (!embedded || typeof embedded !== 'object') return [];
  return Object.values(embedded).find(Array.isArray) || [];
}
