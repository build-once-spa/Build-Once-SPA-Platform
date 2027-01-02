import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { prCommentController } from '../prCommentController.ts';

describe('deploy-cli controllers prCommentController', () => {
  it('requires preview/manifest/sha flags and renders verified PR comment markdown', async () => {
    const deps = await createServices();
    const bad = await prCommentController({
      command: 'pr-comment',
      flags: {},
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(bad.statusCode, 400);

    const ok = await prCommentController({
      command: 'pr-comment',
      flags: {
        'preview-url': 'https://p.example.com/',
        'manifest-url': 'https://p.example.com/version.json',
        sha: 'abcdef12',
        verified: true,
      },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(ok.statusCode, 200);
    assert.ok((ok.rawText ?? '').includes('https://p.example.com/'));
  });
});
