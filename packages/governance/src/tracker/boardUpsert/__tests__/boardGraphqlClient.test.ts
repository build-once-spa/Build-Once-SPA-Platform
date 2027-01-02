import assert from 'node:assert/strict';
import test from 'node:test';
import { createBoardGraphQlContext, formatScopeDiagnostic } from '../boardGraphqlClient.ts';

test('createBoardGraphQlContext and formatScopeDiagnostic construct context and scope message', () => {
  const ctx = createBoardGraphQlContext({ timeoutMs: 5000 });
  assert.equal(ctx.timeoutMs, 5000);
  assert.ok(formatScopeDiagnostic(403, 'bad scope', 'repo').includes('HTTP 403'));
});
