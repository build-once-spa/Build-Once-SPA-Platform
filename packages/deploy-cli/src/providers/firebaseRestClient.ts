import { FirebaseHostingApiError } from './firebaseRestSupport.ts';
import type { FirebaseRestClientOptions, HostingFetchLike } from './firebaseRestSupport.ts';
import { createPreviewChannelOps } from './firebasePreviewChannels.ts';
import { createFirebaseDeployOps } from './firebaseDeployOps.ts';

export { evaluateFirebaseSparkQuotas } from './firebaseRestSupport.ts';
export type {
  EnsurePreviewChannelOptions,
  EnsurePreviewChannelResult,
  FirebasePreviewChannelInfo,
  FirebaseRestClientOptions,
  HostingFetchLike,
  StaticUploadFile,
} from './firebaseRestSupport.ts';

/** Creates a dual-mode Firebase Hosting REST v1beta1 client (`FIREBASE_HOSTING_LIVE_URL` + keyless WIF token). */
export function createFirebaseHostingRestClient(options: FirebaseRestClientOptions = {}) {
  const apiBase = (
    options.apiBaseUrl ?? process.env['FIREBASE_HOSTING_LIVE_URL'] ?? 'https://firebasehosting.googleapis.com'
  ).replace(/\/+$/, '');
  const token = options.accessToken ?? process.env['GOOGLE_OAUTH_ACCESS_TOKEN'] ?? process.env['CLOUDSDK_AUTH_ACCESS_TOKEN'];
  const timeoutMs = options.timeoutMs ?? 15000;
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));

  async function apiJson<T>(method: string, endpoint: string, body?: Record<string, unknown>): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';

    const res = await fetchImpl(`${apiBase}${endpoint}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();

    if (!res.ok) {
      throw new FirebaseHostingApiError(
        `Firebase Hosting API ${method} ${endpoint} failed (${res.status}): ${text.slice(0, 200)}`,
        res.status,
        text,
      );
    }

    return (text ? JSON.parse(text) : {}) as T;
  }

  return {
    ...createPreviewChannelOps(apiJson),
    ...createFirebaseDeployOps({ apiJson, token, timeoutMs, fetchImpl }),
  };
}
