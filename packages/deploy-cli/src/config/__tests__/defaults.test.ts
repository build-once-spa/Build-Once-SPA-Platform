import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FIREBASE_API_BASE_URL,
  DEFAULT_GITHUB_API_BASE_URL,
  isAgenticKillSwitchEnv,
  resolveChromePathEnv,
  resolveFirebaseEnvDefaults,
  resolveGitHubTokenEnv,
} from '../defaults.ts';

describe('deploy-cli config defaults', () => {
  it('resolves API base URLs, tokens, Chrome override, and kill switch from injected env', () => {
    assert.equal(DEFAULT_FIREBASE_API_BASE_URL, 'https://firebasehosting.googleapis.com');
    assert.equal(DEFAULT_GITHUB_API_BASE_URL, 'https://api.github.com');
    assert.equal(resolveChromePathEnv({ CHROME_PATH: ' /usr/bin/chromium ' }), '/usr/bin/chromium');
    assert.deepEqual(
      resolveFirebaseEnvDefaults({ FIREBASE_HOSTING_LIVE_URL: 'http://127.0.0.1:4000/', GOOGLE_OAUTH_ACCESS_TOKEN: 'tok' }),
      { apiBaseUrl: 'http://127.0.0.1:4000', accessToken: 'tok' },
    );
    assert.equal(resolveGitHubTokenEnv({ SYNC_TOKEN: 's1', GITHUB_TOKEN: 'g1' }), 's1');
    assert.equal(isAgenticKillSwitchEnv({ AGENTIC_KILL_SWITCH: 'true' }), true);
    assert.equal(isAgenticKillSwitchEnv({}), false);
  });
});
