import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { resolveFirebaseEnvDefaults } from '../config/defaults.ts';
import type { HostingFetchLike } from './firebaseRestClient.ts';

/** Inputs for idempotently ensuring a Firebase Hosting site exists via REST v1beta1. */
export interface EnsureFirebaseSiteOptions {
  readonly projectId: string;
  readonly siteId: string;
  readonly apiBaseUrl?: string;
  readonly accessToken?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: HostingFetchLike;
}

/** Structured outcome returned by `ensureFirebaseHostingSite`. */
export interface EnsureFirebaseSiteResult {
  readonly projectId: string;
  readonly siteId: string;
  readonly created: boolean;
  readonly defaultUrl: string;
}

const readDefaultUrl = (bodyText: string, siteId: string): string => {
  if (!bodyText) return `https://${siteId}.web.app`;
  const parsed: unknown = JSON.parse(bodyText);
  if (typeof parsed === 'object' && parsed !== null && 'defaultUrl' in parsed && typeof parsed.defaultUrl === 'string') {
    return parsed.defaultUrl;
  }
  return `https://${siteId}.web.app`;
};

/**
 * Idempotently ensures a Firebase Hosting site exists in `projectId` via REST v1beta1 (`GET` -> on
 * `404`, `POST /v1beta1/projects/{projectId}/sites?siteId={siteId}`), enabling zero-click site
 * auto-provisioning in CI with `roles/firebasehosting.admin`.
 */
export const ensureFirebaseHostingSite = async (
  options: EnsureFirebaseSiteOptions,
): Promise<EnsureFirebaseSiteResult> => {
  const projectId = options.projectId.trim();
  const siteId = options.siteId.trim();
  if (!projectId || !siteId) {
    throw new Error('ensureFirebaseHostingSite requires non-empty projectId and siteId.');
  }

  const envDefaults = resolveFirebaseEnvDefaults();
  const apiBase = (options.apiBaseUrl ?? envDefaults.apiBaseUrl).replace(/\/+$/, '');
  const token = options.accessToken ?? envDefaults.accessToken;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));

  const headers: Record<string, string> = { Accept: CONTENT_TYPE.JSON };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const encodedProj = encodeURIComponent(projectId);
  const encodedSite = encodeURIComponent(siteId);
  const getUrl = `${apiBase}/v1beta1/projects/${encodedProj}/sites/${encodedSite}`;
  const getRes = await fetchImpl(getUrl, {
    method: HTTP_METHOD.GET,
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (getRes.ok) {
    const body = await getRes.text();
    return {
      projectId,
      siteId,
      created: false,
      defaultUrl: readDefaultUrl(body, siteId),
    };
  }

  if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`Firebase Hosting site lookup failed (${getRes.status}): ${errText.slice(0, 200)}`);
  }

  const createUrl = `${apiBase}/v1beta1/projects/${encodedProj}/sites?siteId=${encodedSite}`;
  const createRes = await fetchImpl(createUrl, {
    method: HTTP_METHOD.POST,
    headers: { ...headers, 'Content-Type': CONTENT_TYPE.JSON },
    body: '{}',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const createText = await createRes.text();
  if (!createRes.ok) {
    throw new Error(`Firebase Hosting site creation failed (${createRes.status}): ${createText.slice(0, 200)}`);
  }

  return {
    projectId,
    siteId,
    created: true,
    defaultUrl: readDefaultUrl(createText, siteId),
  };
};
