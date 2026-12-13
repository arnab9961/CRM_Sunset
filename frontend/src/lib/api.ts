const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

let accessToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
let onUnauthorized: (() => void) | null = null;

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string>;

  constructor(
    status: number,
    detail: string,
    code = "request_failed",
    fieldErrors: Record<string, string> = {},
  ) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) return false;
        const data = (await response.json()) as { access_token?: string };
        if (data.access_token) {
          accessToken = data.access_token;
          return true;
        }
        return false;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  retry?: boolean;
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_URL}${normalized}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function parseError(response: Response): Promise<ApiError> {
  let detail = "Something went wrong. Please try again.";
  let code = "request_failed";
  let fieldErrors: Record<string, string> = {};
  try {
    const data = (await response.json()) as {
      detail?:
        | string
        | {
            message?: string;
            msg?: string;
            loc?: (string | number)[];
          }[];
      code?: string;
      errors?: { field?: string; message?: string }[];
    };
    if (typeof data.detail === "string") {
      detail = data.detail;
    } else if (Array.isArray(data.detail)) {
      for (const item of data.detail) {
        const location = Array.isArray(item.loc)
          ? item.loc.filter((part) => !["body", "query", "path"].includes(String(part)))
          : [];
        const field = location.length > 0 ? String(location[location.length - 1]) : "";
        const message = (item.msg ?? item.message ?? "").replace(/^Value error, /, "");
        if (field && message) fieldErrors[field] = message;
      }
      if (Object.keys(fieldErrors).length > 0) detail = Object.values(fieldErrors)[0];
    }
    if (data.code) code = data.code;
    if (Array.isArray(data.errors)) {
      fieldErrors = {
        ...fieldErrors,
        ...Object.fromEntries(
          data.errors
            .filter((item) => item.field && item.message)
            .map((item) => [item.field as string, item.message as string]),
        ),
      };
      if (typeof data.detail !== "string") detail = Object.values(fieldErrors)[0] ?? detail;
    }
  } catch {
    // Keep the plain default message if the body is not JSON.
  }
  if (response.status === 403 && detail === "Not authenticated") {
    detail = "Please sign in to continue.";
  }
  return new ApiError(response.status, detail, code, fieldErrors);
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, retry = true } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers,
    body: payload,
    cache: "no-store",
    credentials: "same-origin",
  });

  if (response.status === 401 && retry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retry: false });
    }
    accessToken = null;
    onUnauthorized?.();
    throw new ApiError(401, "Your session has expired. Please sign in again.", "invalid_token");
  }

  if (!response.ok) {
    throw await parseError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiDownload(path: string, query?: Record<string, QueryValue>): Promise<Blob> {
  let token = accessToken;
  const url = buildUrl(path, query);
  let response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
    credentials: "same-origin",
  });
  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      token = accessToken;
      response = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
        credentials: "same-origin",
      });
    }
  }
  if (!response.ok) throw await parseError(response);
  return response.blob();
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>) =>
    apiRequest<T>(path, { query }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: "POST", body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, body: FormData) => apiRequest<T>(path, { method: "POST", body }),
};
