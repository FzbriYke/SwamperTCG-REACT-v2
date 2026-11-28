const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://swampertcg-backend.onrender.com')
  .replace(/\/+$/, '');

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const token = localStorage.getItem('swamper_token');
  if (token) headers.set('Authorization', `Bearer ${token}`);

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
