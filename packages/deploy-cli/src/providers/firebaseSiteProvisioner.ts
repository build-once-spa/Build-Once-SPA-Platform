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

/**
 * Idempotently ensures a Firebase Hosting site exists in `projectId` via REST v1beta1 (`GET` -> on
 * `404`, `POST /v1beta1/projects/{projectId}/sites?siteId={siteId}`), enabling zero-click site
 * auto-provisioning in CI with `roles/firebasehosting.admin`.
 */
export async function ensureFirebaseHostingSite(
  options: EnsureFirebaseSiteOptions,
): Promise<EnsureFirebaseSiteResult> {
  const projectId = options.projectId.trim();
  const siteId = options.siteId.trim();
  if (!projectId || !siteId) {
    throw new Error('ensureFirebaseHostingSite requires non-empty projectId and siteId.');
  }

  const apiBase = (
    options.apiBaseUrl ?? process.env['FIREBASE_HOSTING_LIVE_URL'] ?? 'https://firebasehosting.googleapis.com'
  ).replace(/\/+$/, '');
  const token = options.accessToken ?? process.env['GOOGLE_OAUTH_ACCESS_TOKEN'] ?? process.env['CLOUDSDK_AUTH_ACCESS_TOKEN'];
  const timeoutMs = options.timeoutMs ?? 15_000;
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((url, init) => fetch(url, init));

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const encodedProj = encodeURIComponent(projectId);
  const encodedSite = encodeURIComponent(siteId);
  const getUrl = `${apiBase}/v1beta1/projects/${encodedProj}/sites/${encodedSite}`;
  const getRes = await fetchImpl(getUrl, { method: 'GET', headers, signal: AbortSignal.timeout(timeoutMs) });

  if (getRes.ok) {
    const body = await getRes.text();
    const parsed = (body ? JSON.parse(body) : {}) as { readonly defaultUrl?: string };
    return { projectId, siteId, created: false, defaultUrl: parsed.defaultUrl ?? `https://${siteId}.web.app` };
  }

  if (getRes.status !== 404) {
    const errText = await getRes.text();
    throw new Error(`Firebase Hosting site lookup failed (${getRes.status}): ${errText.slice(0, 200)}`);
  }

  const createUrl = `${apiBase}/v1beta1/projects/${encodedProj}/sites?siteId=${encodedSite}`;
  const createRes = await fetchImpl(createUrl, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const createText = await createRes.text();
  if (!createRes.ok) {
    throw new Error(`Firebase Hosting site creation failed (${createRes.status}): ${createText.slice(0, 200)}`);
  }

  const created = (createText ? JSON.parse(createText) : {}) as { readonly defaultUrl?: string };
  return { projectId, siteId, created: true, defaultUrl: created.defaultUrl ?? `https://${siteId}.web.app` };
}
