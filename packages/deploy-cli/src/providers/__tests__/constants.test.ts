import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FIREBASE_SPARK_QUOTAS,
  HOSTING_PROVIDERS,
  isHostingProviderId,
} from '../constants.ts';

describe('deploy-cli providers constants', () => {
  it('exposes hosting provider IDs, type guard, and Firebase Spark quota caps', () => {
    assert.deepEqual(HOSTING_PROVIDERS, ['aws-s3-cloudfront', 'gcp-firebase-hosting']);
    assert.equal(isHostingProviderId('aws-s3-cloudfront'), true);
    assert.equal(isHostingProviderId('gcp-firebase-hosting'), true);
    assert.equal(isHostingProviderId('unknown'), false);
    assert.equal(FIREBASE_SPARK_QUOTAS.defaultPreviewExpires, '14d');
  });
});
