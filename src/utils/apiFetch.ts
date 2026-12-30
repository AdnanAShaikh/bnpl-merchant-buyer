const API_URL = import.meta.env.VITE_API_URL;

let refreshPromise: Promise<boolean> | null = null;

// ─── Cross-tab refresh coordination ───────────────────────────────────────────
// Refresh tokens are single-use (the server rotates them on every refresh), so
// if two browser tabs refresh at the same moment they'd replay the same token
// and trip the server's reuse-detection — logging the user out everywhere. The
// Web Locks API serializes refreshes across all tabs of this origin; a short
// "recently refreshed" window then lets the waiting tabs skip a now-redundant
// refresh once the cookie is already fresh. Falls back to a plain refresh where
// the Web Locks API is unavailable.
const REFRESH_LOCK = "bnpl_token_refresh";
const LAST_REFRESH_KEY = "bnpl_last_refresh_at";
const RECENT_REFRESH_MS = 10_000;

interface LockManagerLike {
  request<T>(name: string, cb: () => Promise<T> | T): Promise<T>;
}

const readLastRefresh = (): number => {
  try {
    return Number(localStorage.getItem(LAST_REFRESH_KEY) || 0);
  } catch {
    return 0;
  }
};

const markRefreshed = (): void => {
  try {
    localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
  } catch {
    return;
  }
};

// The actual refresh call, run while holding the cross-tab lock.
const runRefresh = async (): Promise<boolean> => {
  // Another tab refreshed moments ago → our cookie is already fresh, skip it.
  if (Date.now() - readLastRefresh() < RECENT_REFRESH_MS) return true;

  const ok = await fetch(`${API_URL}/api/auth/refresh/bnplToken`, {
    method: "GET",
    credentials: "include",
  })
    .then((r) => r.ok)
    .catch(() => false);

  if (ok) markRefreshed();
  return ok;
};

const refreshAccessToken = (): Promise<boolean> => {
  // 1) within this tab: collapse concurrent refreshes into one in-flight call
  if (!refreshPromise) {
    const locks =
      typeof navigator !== "undefined"
        ? (navigator as unknown as { locks?: LockManagerLike }).locks
        : undefined;

    // 2) across tabs: serialize via Web Locks (fallback: just run it)
    refreshPromise = (locks ? locks.request(REFRESH_LOCK, runRefresh) : runRefresh())
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

export const apiFetch = async (
  endpoint: string,
  options: RequestInit = {},
  isRetry = false,
): Promise<Response> => {
  const res = await fetch(`${API_URL}${endpoint}`, {
    credentials: "include",
    ...options,
  });

  const isAuthCall =
    endpoint.includes("/auth/refresh") ||
    endpoint.includes("/auth/login") ||
    endpoint.includes("/auth/logout");

  // access token expired → refresh once → retry the original call
  if (res.status === 401 && !isRetry && !isAuthCall) {
    const ok = await refreshAccessToken();
    if (ok) {
      return apiFetch(endpoint, options, true);
    }
  }

  return res;
};
