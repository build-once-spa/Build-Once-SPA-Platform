import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildBasePathOptions,
  resolveEffectiveGlobal,
  resolveHistoryMode,
} from '../routerOptions.ts';

describe('client-router routerOptions helpers', () => {
  it('resolves explicit or synthetic runtime globals from base-path options', () => {
    const explicit = { location: { pathname: '/explicit' } };
    assert.equal(resolveEffectiveGlobal({ runtimeGlobal: explicit }), explicit);
    assert.equal(resolveEffectiveGlobal({}), undefined);
    assert.deepEqual(resolveEffectiveGlobal({ pathname: '/only-path' }), {
      location: { pathname: '/only-path' },
    });
    assert.deepEqual(resolveEffectiveGlobal({ protocol: 'file:' }), {
      location: { protocol: 'file:' },
    });
    assert.deepEqual(resolveEffectiveGlobal({ pathname: '/opt/app/index.html', protocol: 'file:' }), {
      location: { pathname: '/opt/app/index.html', protocol: 'file:' },
    });
  });

  it('forwards defined base-path options without undefined keys', () => {
    assert.deepEqual(buildBasePathOptions({}, undefined), {});

    const runtimeGlobal = { location: { pathname: '/previews/pr-1/x' } };
    const built = buildBasePathOptions({
      override: '/override',
      mountPatterns: ['/mount'],
      defaultBasePath: '/fallback',
      metaTagName: 'custom-base',
      protocol: 'https:',
      pathname: '/path',
      runtimeGlobal,
    }, runtimeGlobal);
    assert.deepEqual(built, {
      override: '/override',
      mountPatterns: ['/mount'],
      defaultBasePath: '/fallback',
      metaTagName: 'custom-base',
      protocol: 'https:',
      pathname: '/path',
      runtimeGlobal,
    });
  });

  it('resolves explicit and automatic history modes', () => {
    assert.equal(resolveHistoryMode('hash', false), 'hash');
    assert.equal(resolveHistoryMode('hash', true), 'hash');
    assert.equal(resolveHistoryMode('history', true), 'history');
    assert.equal(resolveHistoryMode('auto', true), 'hash');
    assert.equal(resolveHistoryMode('auto', false), 'history');
    assert.equal(resolveHistoryMode(undefined, true), 'hash');
    assert.equal(resolveHistoryMode(undefined, false), 'history');
  });
});
