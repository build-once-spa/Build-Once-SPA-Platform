import assert from 'node:assert/strict';
import test from 'node:test';
import { checkContextTarget } from '../contextCheckHelpers.ts';

test('checkContextTarget reports adapter-missing when target file does not exist', () => {
  const findings = checkContextTarget(
    {
      kind: 'agents-md',
      path: '/tmp/nonexistent-agents-md-12345.md',
      configuredPath: 'AGENTS.md',
      content: 'x',
      repoScoped: true,
    },
    { manifestVersion: 'v1', rfcs: [] },
    1024,
  );
  assert.equal(findings[0]?.code, 'adapter-missing');
});
