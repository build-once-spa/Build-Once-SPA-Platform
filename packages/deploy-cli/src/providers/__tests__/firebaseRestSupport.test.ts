import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FirebaseHostingApiError,
  evaluateFirebaseSparkQuotas,
  isQuotaExceeded,
  normalizePreviewChannel,
  stalePreviewChannelCandidates,
} from '../firebaseRestSupport.ts';

describe('deploy-cli providers firebaseRestSupport', () => {
  it('detects quota errors, normalizes channels, ranks stale candidates, and checks Spark limits', () => {
    assert.equal(isQuotaExceeded(new FirebaseHostingApiError('limit', 429, 'quota')), true);
    assert.equal(isQuotaExceeded(new Error('other')), false);

    assert.equal(normalizePreviewChannel({}), null);
    const ch = normalizePreviewChannel({ name: 'sites/s/channels/pr-3', url: 'https://x.web.app' });
    assert.equal(ch?.channelId, 'pr-3');

    const stale = stalePreviewChannelCandidates(
      [
        { channelId: 'live', name: 'sites/s/channels/live' },
        { channelId: 'pr-2', name: 'sites/s/channels/pr-2', createTime: '2026-01-01T00:00:00Z' },
        { channelId: 'pr-5', name: 'sites/s/channels/pr-5', createTime: '2026-01-02T00:00:00Z' },
      ],
      'pr-9',
      [5],
    );
    assert.deepEqual(stale.map((c) => c.channelId), ['pr-2']);

    assert.equal(evaluateFirebaseSparkQuotas([{ path: 'a.js', sizeBytes: 1024 }]).ok, true);
    assert.equal(evaluateFirebaseSparkQuotas([{ path: 'huge.bin', sizeBytes: 3 * 1024 * 1024 * 1024 }]).ok, false);
  });
});
