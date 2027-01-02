import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveTokenCandidates } from '../boardUpsertLoader.ts';

test('resolveTokenCandidates deduplicates explicit and fallback tokens', async () => {
  const tokens = await resolveTokenCandidates({
    projectIds: ['PVT_1'],
    token: 'tok-a',
    fallbackToken: 'tok-a',
  }, []);
  assert.deepEqual(tokens, ['tok-a']);
});
