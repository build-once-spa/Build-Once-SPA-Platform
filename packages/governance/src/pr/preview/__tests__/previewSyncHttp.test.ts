import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGithubPreviewHeaders,
  findMarkedCommentId,
  readStringField,
  sendPreviewRequest,
} from '../previewSyncHttp.ts';

describe('previewSyncHttp', () => {
  it('builds headers, finds marked comment IDs, and reads string fields safely', () => {
    assert.equal(buildGithubPreviewHeaders('tok')['Authorization'], 'Bearer tok');
    assert.equal(buildGithubPreviewHeaders()['Authorization'], undefined);

    const rawList = JSON.stringify([{ id: 1, body: 'other' }, { id: 9, body: 'hello <!-- marker -->' }]);
    assert.equal(findMarkedCommentId(rawList, '<!-- marker -->'), 9);
    assert.equal(findMarkedCommentId('{}', '<!-- marker -->'), undefined);

    assert.equal(readStringField(JSON.stringify({ body: 'ok', count: 2 }), 'body'), 'ok');
    assert.equal(readStringField(JSON.stringify({ count: 2 }), 'body'), '');
  });

  it('sends JSON bodies with Content-Type when provided', async () => {
    let contentType = '';
    const res = await sendPreviewRequest(
      async (_url, init) => {
        const h = (init?.headers ?? {}) as Record<string, string>;
        contentType = h['Content-Type'] ?? '';
        return new Response('created', { status: 201 });
      },
      'https://api.example.test/comments',
      'POST',
      { Accept: 'application/json' },
      5000,
      { body: 'hi' },
    );

    assert.equal(contentType, 'application/json');
    assert.equal(res.status, 201);
    assert.equal(res.ok, true);
  });
});
