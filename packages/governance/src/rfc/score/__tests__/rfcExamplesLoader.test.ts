import assert from 'node:assert/strict';
import test from 'node:test';
import { loadExamplesDocument } from '../rfcExamplesLoader.ts';

test('loadExamplesDocument returns null markdown when local file is absent and remote fetch is disabled', async () => {
  const res = await loadExamplesDocument('examples/missing-12345.md', { rootDir: '/tmp', manifestSourceMode: 'local' });
  assert.equal(res.markdown, null);
});
