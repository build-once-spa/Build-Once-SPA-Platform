import assert from 'node:assert/strict';
import test from 'node:test';
import { scanPublishSafetyContent } from '../publishSafetyScanner.ts';
import type { PublishSafetyFinding } from '../types.ts';

test('scanPublishSafetyContent flags configured forbidden terms', () => {
  const findings: PublishSafetyFinding[] = [];
  scanPublishSafetyContent('README.md', 'Contains ForbiddenSecretTerm here', ['ForbiddenSecretTerm'], findings);
  assert.equal(findings.length, 1);
  assert.equal(findings[0]?.category, 'forbidden-term');
});
