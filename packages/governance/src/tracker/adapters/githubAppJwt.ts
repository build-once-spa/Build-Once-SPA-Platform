import crypto from 'node:crypto';
import { CONTENT_TYPE } from '@build-once-spa/contracts/http';
import type { TrackerFetchLike } from '../types/tracker.ts';

const toBase64Url = (input: Buffer | string): string => {
  return Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
};

/** Normalizes literal `\n` escape sequences into real PEM newlines when loaded from env vars. */
export const normalizePrivateKeyPem = (raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed.includes('\\n') && !trimmed.includes('\n')) {
    return trimmed.replace(/\\n/g, '\n').trim();
  }

  return trimmed;
};

/** Signs a short-lived RS256 GitHub App JWT (`<= 9 min`) using Node's built-in `node:crypto`. */
export const createGitHubAppJwt = (
  appId: string,
  privateKeyPem: string,
  nowSec = Math.floor(Date.now() / 1000),
): string => {
  const trimmedId = appId.trim();
  const pem = normalizePrivateKeyPem(privateKeyPem);
  if (!trimmedId) throw new Error('GitHub App ID (or Client ID) is required.');
  if (!pem.includes('PRIVATE KEY')) throw new Error('GitHub App private key must be a valid PEM block.');

  const header = toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      iat: nowSec - 60,
      exp: nowSec + 540,
      iss: trimmedId,
    }),
  );

  const signingInput = `${header}.${payload}`;
  const signature = crypto.createSign('RSA-SHA256').update(signingInput).end().sign(pem);

  return `${signingInput}.${toBase64Url(signature)}`;
};

/** Sends a signed GitHub App API request and returns parsed JSON as `unknown`. */
export const requestAppJson = async (
  fetchImpl: TrackerFetchLike,
  baseUrl: string,
  timeoutMs: number,
  method: string,
  endpointPath: string,
  jwt: string,
): Promise<unknown> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
      method,
      headers: {
        accept: CONTENT_TYPE.GITHUB_JSON,
        authorization: `Bearer ${jwt}`,
        'x-github-api-version': '2022-11-28',
      },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`GitHub App auth ${method} ${endpointPath} failed (${res.status}): ${text.slice(0, 200)}`);
    }

    const parsed: unknown = text ? JSON.parse(text) : {};
    return parsed;
  } finally {
    clearTimeout(timer);
  }
};
