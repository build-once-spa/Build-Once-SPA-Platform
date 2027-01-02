import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatLiveVerifiedComment,
  formatPendingTierComment,
  formatVerificationFailedComment,
} from '../deliveryComments.ts';

describe('deliveryComments', () => {
  it('renders verification-failed, live-verified, and pending-tier Markdown comments', () => {
    const fail = formatVerificationFailedComment({
      event: 'verification-failed',
      commitSha: '1234abcd',
      verificationTier: 'qa',
      verifier: 'qa-bot',
      liveUrl: 'https://app.test',
      failureReason: '500 on login',
    });
    assert.match(fail, /delivery:verification-failed/);
    assert.match(fail, /500 on login/);

    const ok = formatLiveVerifiedComment(
      { event: 'live-verified', commitSha: '1234abcd', liveUrl: 'https://app.test' },
      {
        stage: 'post-prod',
        commitSha: '1234abcd',
        floor: 'dev',
        requiredTiers: ['agentic', 'dev'],
        passedTiers: ['agentic', 'dev'],
        missingTiers: [],
        failedTiers: [],
        satisfied: true,
      },
    );
    assert.match(ok, /Verification Floor \(`dev`\)/);

    const pending = formatPendingTierComment(
      { event: 'live-verified', commitSha: '1234abcd' },
      {
        stage: 'post-prod',
        commitSha: '1234abcd',
        floor: 'qa',
        requiredTiers: ['agentic', 'dev', 'qa'],
        passedTiers: ['agentic'],
        missingTiers: ['dev', 'qa'],
        failedTiers: [],
        satisfied: false,
      },
    );
    assert.match(pending, /Remaining Required Tiers:\*\* dev, qa/);
  });
});
