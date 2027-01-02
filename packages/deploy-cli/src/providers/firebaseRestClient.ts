import { CONTENT_TYPE } from '@build-once-spa/contracts/http';
import { resolveFirebaseEnvDefaults } from '../config/defaults.ts';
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
export const createFirebaseHostingRestClient = (options: FirebaseRestClientOptions = {}) => {
  const envDefaults = resolveFirebaseEnvDefaults();
  const apiBase = (options.apiBaseUrl ?? envDefaults.apiBaseUrl).replace(/\/+$/, '');
  const token = options.accessToken ?? envDefaults.accessToken;
  const timeoutMs = options.timeoutMs ?? 15000;
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));

  const apiJson = async (method: string, endpoint: string, body?: Record<string, unknown>): Promise<unknown> => {
    const headers: Record<string, string> = { Accept: CONTENT_TYPE.JSON };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (body) headers['Content-Type'] = CONTENT_TYPE.JSON;

    const res = await fetchImpl(`${apiBase}${endpoint}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();

    if (!res.ok) {
      throw new FirebaseHostingApiError(
        `Firebase Hosting API ${method} ${endpoint} failed (${res.status}): ${text.slice(0, 200)}`,
        res.status,
        text,
      );
    }

    const parsed: unknown = text ? JSON.parse(text) : {};
    return parsed;
  };

  return {
    ...createPreviewChannelOps(apiJson),
    ...createFirebaseDeployOps({
      apiJson,
      token,
      timeoutMs,
      fetchImpl,
    }),
  };
};
