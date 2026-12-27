import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_AUTH_TOKEN_ENV,
  DEFAULT_NPM_REGISTRY_URL,
  DEFAULT_PUBLISH_TAG,
  resolvePublisherProcessEnv,
} from '../defaults.ts';

describe('npm-publisher config defaults', () => {
  it('exposes canonical registry, token env, and dist-tag defaults', () => {
    assert.equal(DEFAULT_NPM_REGISTRY_URL, 'https://registry.npmjs.org/');
    assert.equal(DEFAULT_AUTH_TOKEN_ENV, 'NPM_TOKEN');
    assert.equal(DEFAULT_PUBLISH_TAG, 'latest');
    const env = resolvePublisherProcessEnv();
    assert.equal(typeof env, 'object');
  });
});
