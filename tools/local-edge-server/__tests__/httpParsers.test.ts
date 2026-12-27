import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONTENT_TYPES,
  mapUriToDisk,
  parseCookies,
  parseHeaders,
  parseQueryString,
  resolveCacheControl,
} from '../httpParsers.ts';

describe('tools/local-edge-server httpParsers', () => {
  it('parses cookies, query parameters, headers, cache-control, and maps URIs to disk', () => {
    assert.ok(CONTENT_TYPES['.html']?.includes('text/html'));
    assert.deepEqual(parseCookies('a=1; preview_session=tok'), {
      a: { value: '1' },
      preview_session: { value: 'tok' },
    });

    const qs = parseQueryString(new URLSearchParams('x=1&x=2'));
    assert.equal(qs['x']?.value, '1');
    assert.equal(qs['x']?.multiValue?.length, 2);

    const headers = parseHeaders({ 'X-Custom': 'yes', 'set-cookie': ['a=1', 'b=2'] });
    assert.equal(headers['x-custom']?.value, 'yes');
    assert.equal(headers['set-cookie']?.value, 'a=1, b=2');

    assert.ok(resolveCacheControl('/previews/pr-1/index.html').includes('max-age=60'));
    assert.ok(resolveCacheControl('/assets/app.abc.js').includes('immutable'));

    const mapped = mapUriToDisk('/previews/pr-1/index.html', {
      stableRoot: '/srv/stable',
      previewRoot: '/srv/preview',
      canaryRoot: '/srv/canary',
      canaryReleasePath: '/releases/canary',
      hasCanary: true,
    });
    assert.equal(mapped.baseDir, '/srv/preview');
    assert.equal(mapped.filePath, '/srv/preview/index.html');
  });
});
