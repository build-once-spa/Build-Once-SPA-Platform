import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FORBIDDEN_OUTREACH_FILENAMES,
  FORBIDDEN_PROMO_CONTENT_PATTERNS,
  isForbiddenOutreachFilename,
  matchForbiddenPromoContent,
} from '../publishSafetyAuditOutreach.ts';

describe('validators/publishSafetyAuditOutreach', () => {
  it('matches forbidden outreach filenames case-insensitively', () => {
    assert.equal(FORBIDDEN_OUTREACH_FILENAMES.length, 6);
    assert.equal(isForbiddenOutreachFilename('docs/outreach.md'), true);
    assert.equal(isForbiddenOutreachFilename('OUTREACH.PDF'), true);
    assert.equal(isForbiddenOutreachFilename('SHOW_HN.MD'), true);
    assert.equal(isForbiddenOutreachFilename('README.md'), false);
  });

  it('matches forbidden promotional content patterns case-insensitively', () => {
    assert.equal(FORBIDDEN_PROMO_CONTENT_PATTERNS.length, 9);
    const samplePromo = ['Show', 'HN'].join(' ');
    assert.equal(matchForbiddenPromoContent(`## 60-Second ${samplePromo} Demo`), samplePromo);
    assert.equal(matchForbiddenPromoContent('## 60-Second Quick-Start Demo'), undefined);
  });
});
