import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  createGitHubAppJwt,
  createGitHubAppTokenProvider,
  createGitHubTrackerAdapter,
  normalizePrivateKeyPem,
  syncParentIssue,
} from '../index.ts';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(data);
    },
  };
}

describe('GitHub App RS256 JWT & Per-Owner Installation Token Provider', () => {
  it('should sign a valid RS256 JWT verifiable against the App public key and normalize escaped PEM newlines', () => {
    const escapedPem = privateKey.replace(/\n/g, '\\n');
    assert.equal(normalizePrivateKeyPem(escapedPem), privateKey.trim());

    const jwt = createGitHubAppJwt('Iv23liTestAppId', escapedPem, 1_700_000_000);
    const parts = jwt.split('.');
    assert.equal(parts.length, 3);

    const [headerB64, payloadB64, sigB64] = parts as [string, string, string];
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as { alg: string; typ: string };
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      iss: string;
      iat: number;
      exp: number;
    };

    assert.deepEqual(header, { alg: 'RS256', typ: 'JWT' });
    assert.equal(payload.iss, 'Iv23liTestAppId');
    assert.equal(payload.iat, 1_699_999_940);
    assert.equal(payload.exp, 1_700_000_540);

    const verified = crypto
      .createVerify('RSA-SHA256')
      .update(`${headerB64}.${payloadB64}`)
      .end()
      .verify(publicKey, Buffer.from(sigB64, 'base64url'));
    assert.equal(verified, true);
  });

  it('should reject missing appId or invalid PEM strings fail-fast', () => {
    assert.throws(() => createGitHubAppJwt('', privateKey), /App ID/);
    assert.throws(() => createGitHubAppJwt('12345', 'not-a-pem'), /PEM/);
  });

  it('should mint, cache per owner, refresh near expiry, and switch tokens dynamically across owners during parent rollup', async () => {
    let clockMs = Date.parse('2026-12-17T18:00:00Z');
    const authCalls: string[] = [];
    const apiAuthHeaders: Record<string, string[]> = {};

    const getToken = createGitHubAppTokenProvider({
      appId: '123456',
      privateKeyPem: privateKey,
      nowMs: () => clockMs,
      fetchImpl: async (url, init) => {
        authCalls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.endsWith('/repos/bbcawodu/portfolio/installation')) return jsonResponse({ id: 101 });
        if (url.endsWith('/repos/build-once-spa/Build-Once-SPA-Platform/installation')) return jsonResponse({ id: 202 });
        if (url.endsWith('/app/installations/101/access_tokens')) {
          return jsonResponse({
            token: `ghs_bbcawodu_${clockMs}`,
            expires_at: new Date(clockMs + 3600_000).toISOString(),
          });
        }
        if (url.endsWith('/app/installations/202/access_tokens')) {
          return jsonResponse({
            token: `ghs_bosp_${clockMs}`,
            expires_at: new Date(clockMs + 3600_000).toISOString(),
          });
        }
        return jsonResponse({ message: 'Not Found' }, 404);
      },
    });

    const adapter = createGitHubTrackerAdapter({
      getToken,
      fetchImpl: async (url, init) => {
        const auth = String((init?.headers as Record<string, string>)?.['authorization'] ?? '');
        const key = `${init?.method ?? 'GET'} ${new URL(url).pathname}`;
        apiAuthHeaders[key] = [...(apiAuthHeaders[key] ?? []), auth];

        if (key === 'GET /repos/bbcawodu/portfolio/issues/11') {
          return jsonResponse({
            number: 11,
            title: 'Remove shim',
            state: 'closed',
            html_url: 'https://g/p/11',
          });
        }
        if (key === 'GET /repos/bbcawodu/portfolio/issues/11/parent') {
          return jsonResponse({
            number: 1,
            title: 'Epic',
            state: 'open',
            html_url: 'https://g/bosp/1',
            repository_url: 'https://api.github.com/repos/build-once-spa/Build-Once-SPA-Platform',
          });
        }
        if (key === 'GET /repos/build-once-spa/Build-Once-SPA-Platform/issues/1/sub_issues') {
          return jsonResponse([
            {
              number: 7,
              title: 'Publish vite',
              state: 'closed',
              html_url: 'https://g/bosp/7',
              repository_url: 'https://api.github.com/repos/build-once-spa/Build-Once-SPA-Platform',
            },
            {
              number: 11,
              title: 'Remove shim',
              state: 'closed',
              html_url: 'https://g/p/11',
              repository_url: 'https://api.github.com/repos/bbcawodu/portfolio',
            },
          ]);
        }
        if (key === 'GET /repos/build-once-spa/Build-Once-SPA-Platform/issues/1/comments') {
          return jsonResponse([]);
        }
        return jsonResponse({ ok: true });
      },
    });

    const result = await syncParentIssue(adapter, {
      owner: 'bbcawodu',
      repo: 'portfolio',
      number: 11,
    });
    assert.equal(result.closedParent, true);
    assert.equal(result.closedCount, 2);
    assert.equal(result.totalCount, 2);

    assert.equal(authCalls.length, 4, 'Should mint exactly once per distinct owner (bbcawodu + build-once-spa)');
    assert.ok(apiAuthHeaders['GET /repos/bbcawodu/portfolio/issues/11']?.[0]?.includes('ghs_bbcawodu_'));
    assert.ok(apiAuthHeaders['PATCH /repos/build-once-spa/Build-Once-SPA-Platform/issues/1']?.[0]?.includes('ghs_bosp_'));

    // Advance 56 minutes (past 5-min refresh skew) and confirm token refreshes automatically.
    clockMs += 56 * 60 * 1000;
    const refreshed = await getToken('bbcawodu/portfolio');
    assert.equal(refreshed, `ghs_bbcawodu_${clockMs}`);
  });
});
