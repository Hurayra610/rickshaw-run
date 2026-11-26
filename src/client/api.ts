import type {
  ApiError,
  OkResponse,
  ResultsResponse,
  ShareResponse,
  SubmitRequest,
  SubmitResponse,
  TodayResponse,
} from '../shared/api';

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };

const isApiError = (v: unknown): v is ApiError =>
  typeof v === 'object' &&
  v !== null &&
  'status' in v &&
  v.status === 'error' &&
  'code' in v &&
  'message' in v;

const isOk = <T extends { status: 'ok' }>(v: unknown): v is T =>
  typeof v === 'object' && v !== null && 'status' in v && v.status === 'ok';

const offline: ApiError = {
  status: 'error',
  code: 'server',
  message: 'No connection. Check your signal and try again.',
};

const call = async <T extends { status: 'ok' }>(
  path: string,
  init?: RequestInit,
  retries = 1
): Promise<Result<T>> => {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(path, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init?.headers },
      });
      const body: unknown = await res.json().catch(() => null);
      if (isApiError(body)) {
        // Retry only server-side hiccups; never retry a rejection.
        if (body.code === 'server' && attempt < retries) continue;
        return { ok: false, error: body };
      }
      if (res.ok && isOk<T>(body)) return { ok: true, data: body };
      if (attempt < retries) continue;
      return {
        ok: false,
        error: { ...offline, message: `Unexpected reply (${res.status}).` },
      };
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        continue;
      }
      return { ok: false, error: offline };
    }
  }
};

export const api = {
  today: () => call<TodayResponse>('/api/today'),
  submit: (body: SubmitRequest) =>
    call<SubmitResponse>(
      '/api/submit',
      { method: 'POST', body: JSON.stringify(body) },
      2
    ),
  results: (date: string) =>
    call<ResultsResponse>(`/api/results?date=${encodeURIComponent(date)}`),
  onboarded: () =>
    call<OkResponse>('/api/onboarded', { method: 'POST', body: '{}' }),
  share: (date: string) =>
    call<ShareResponse>(
      '/api/share',
      { method: 'POST', body: JSON.stringify({ date }) },
      0
    ),
};

/** Unsent scored routes survive reloads, so a failed submit is never lost. */
const pendingKey = (date: string) => `rr:pending:${date}`;

export const pending = {
  save(date: string, moves: readonly string[]) {
    try {
      localStorage.setItem(pendingKey(date), JSON.stringify(moves));
    } catch {
      // storage unavailable (private mode): in-memory state still has the route
    }
  },
  load(date: string): string[] | null {
    try {
      const raw = localStorage.getItem(pendingKey(date));
      const v: unknown = raw ? JSON.parse(raw) : null;
      return Array.isArray(v) && v.every((m) => typeof m === 'string')
        ? v
        : null;
    } catch {
      return null;
    }
  },
  clear(date: string) {
    try {
      localStorage.removeItem(pendingKey(date));
    } catch {
      // ignore
    }
  },
};

export const local = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`rr:${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`rr:${key}`, value);
    } catch {
      // ignore
    }
  },
};
