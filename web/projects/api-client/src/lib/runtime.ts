import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

/** Generasiya olunan servis metodlarının son (istəyə bağlı) arqumenti. */
export interface ApiRequestOptions {
  /** Pul hərəkət etdirən POST-lar üçün (`Idempotency-Key` başlığı). */
  idempotencyKey?: string;
  headers?: Record<string, string>;
  context?: HttpContext;
}

export interface ApiCall {
  method: string;
  url: string;
  query?: Record<string, unknown>;
  headers?: Record<string, unknown>;
  body?: unknown;
  responseType: 'json' | 'blob' | 'text' | 'none';
  options?: ApiRequestOptions;
}

/** Obyektdən verilmiş açarları seçir (undefined parametrlər ötürülmür). */
export function pick(source: Record<string, unknown> | undefined, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null) out[key] = value;
  }
  return out;
}

function toParams(query: Record<string, unknown> | undefined): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item === undefined || item === null) continue;
      params = params.append(key, item instanceof Date ? item.toISOString() : String(item));
    }
  }
  return params;
}

function toHeaders(call: ApiCall): HttpHeaders {
  let headers = new HttpHeaders();
  for (const [key, value] of Object.entries({ ...call.headers, ...call.options?.headers })) {
    if (value !== undefined && value !== null) headers = headers.set(key, String(value));
  }
  if (call.options?.idempotencyKey) headers = headers.set('Idempotency-Key', call.options.idempotencyKey);
  return headers;
}

/** Generasiya olunan kodun yeganə HTTP nöqtəsi. */
export function send<T>(http: HttpClient, call: ApiCall): Observable<T> {
  const base = {
    body: call.body,
    params: toParams(call.query),
    headers: toHeaders(call),
    context: call.options?.context,
  };
  switch (call.responseType) {
    case 'blob':
      return http.request(call.method, call.url, { ...base, responseType: 'blob' }) as unknown as Observable<T>;
    case 'text':
      return http.request(call.method, call.url, { ...base, responseType: 'text' }) as unknown as Observable<T>;
    default:
      return http.request<T>(call.method, call.url, { ...base, responseType: 'json' });
  }
}
