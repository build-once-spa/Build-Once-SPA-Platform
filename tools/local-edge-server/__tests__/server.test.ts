import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLocalEdgeServer } from '../server.ts';

describe('tools/local-edge-server server', () => {
  it('constructs an http.Server instance without binding a port on creation', () => {
    const server = createLocalEdgeServer({ previewAccessControl: { allowedTokens: ['qa'] } });
    assert.equal(server.listening, false);
    server.close();
  });
});
