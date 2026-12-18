const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

// In-memory only (no localStorage/sessionStorage persistence of sensitive tokens);
// browser sessions rely primarily on HttpOnly ecotrack_access + ecotrack_refresh cookies.
let accessTokenMemory: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

export const SESSION_EXPIRED_EVENT = 'ecotrack:session-expired';

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export class ApiError extends Error {
  statusCode: number;
  details: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function notifySessionExpired() {
  accessTokenMemory = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}

async function attemptRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        setAccessToken(null);
        return false;
      }
      const data = (await res.json()) as { accessToken?: string };
      if (data.accessToken) {
        setAccessToken(data.accessToken);
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    // ignore non-json error body
  }
  const rawMsg = payload.message;
  const message = Array.isArray(rawMsg)
    ? rawMsg.join(', ')
    : typeof rawMsg === 'string'
      ? rawMsg
      : `Request failed with status ${res.status}`;
  return new ApiError(message, res.status, payload);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRetry?: boolean } = {},
): Promise<T> {
  const buildHeaders = () => {
    const token = getAccessToken();
    const headers = new Headers(options.headers);
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }
    return headers;
  };

  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: buildHeaders(),
    credentials: 'include',
  });

  if (
    res.status === 401 &&
    !options.skipAuthRetry &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshed = await attemptRefreshToken();
    if (refreshed) {
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: buildHeaders(),
        credentials: 'include',
      });
    } else if (!path.startsWith('/auth/me')) {
      notifySessionExpired();
    }
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export async function apiUpload<T>(path: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch<T>(path, {
    method: 'POST',
    body: formData,
  });
}

export async function apiDownload(path: string, filename: string) {
  const runDownload = () => {
    const token = getAccessToken();
    return fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
  };

  let res = await runDownload();
  if (res.status === 401) {
    const refreshed = await attemptRefreshToken();
    if (refreshed) {
      res = await runDownload();
    } else {
      notifySessionExpired();
    }
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function resolveApiMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE.replace(/\/api\/v1\/?$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}
