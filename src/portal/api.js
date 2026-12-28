import { markSession } from '../lib/auth';

// El token CSRF se guarda solo en memoria.
let csrf = '';

export class ApiError extends Error {
  constructor(status, error) {
    super(error?.message || 'No se pudo conectar con el servidor. Intenta de nuevo.');
    this.status = status;
    this.code = error?.code;
    this.details = error?.details;
  }
}

async function send(method, path, body) {
  let response;
  try {
    response = await fetch(`/api/v1/${path}`, {
      method,
      credentials: 'same-origin',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(csrf && { 'X-CSRF-Token': csrf }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(response.status, data?.error);
  if (data.csrfToken) csrf = data.csrfToken;
  return data;
}

export async function api(method, path, body, retried = false) {
  try {
    if (method !== 'GET' && !csrf && !/^(auth\/login|invitations\/accept)/.test(path)) await send('GET', 'auth/csrf');
    return await send(method, path, body);
  } catch (error) {
    if (error.code === 'CSRF_INVALID' && !retried) {
      csrf = '';
      return api(method, path, body, true);
    }
    if (error.status === 401 && error.code === 'UNAUTHORIZED') {
      markSession(false);
      location.replace('/login');
    }
    throw error;
  }
}

export const get = (path) => api('GET', path);
export const post = (path, body) => api('POST', path, body);
export const patch = (path, body) => api('PATCH', path, body);
export const put = (path, body) => api('PUT', path, body);
export const del = (path) => api('DELETE', path);
