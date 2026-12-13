// Keeps optional Bearer token strictly in React/JS memory (never localStorage or sessionStorage)
// while browser cookies (HttpOnly) persist sessions cleanly across reloads.
let inMemoryAccessToken: string | null = null;

export function setMemoryAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getApiHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'RafiqWeb',
    ...extra,
  };
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return headers;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly errorCode: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const mergedHeaders = {
    ...getApiHeaders(),
    ...(init.headers as Record<string, string> | undefined),
  };

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: mergedHeaders,
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof parsed.errorCode === 'string' ? parsed.errorCode : undefined,
      typeof parsed.error === 'string' ? parsed.error : `Request failed (${res.status})`,
    );
  }

  return parsed as T;
}
