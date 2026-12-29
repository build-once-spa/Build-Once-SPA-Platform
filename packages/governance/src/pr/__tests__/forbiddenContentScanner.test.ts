import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { redactMatchedSecret, scanPatchForbiddenContent } from '../forbiddenContentScanner.ts';

describe('redactMatchedSecret', () => {
  it('never leaks the full secret and handles short values safely', () => {
    assert.equal(redactMatchedSecret('ab'), '***[2 chars]');
    assert.equal(redactMatchedSecret('abcd'), '***[4 chars]');
    assert.equal(redactMatchedSecret('abcde'), 'a…[5 chars]');

    const syntheticKey = ['AKIA', '1234567890ABCDEF'].join('');
    const redacted = redactMatchedSecret(syntheticKey);
    assert.equal(redacted, 'AKIA…[20 chars]');
    assert.equal(redacted.includes(syntheticKey), false);
  });
});

describe('scanPatchForbiddenContent', () => {
  it('reports accurate unified diff hunk line numbers for single and multiple matches', () => {
    const syntheticKey = ['AKIA', '1234567890ABCDEF'].join('');
    const syntheticKey2 = ['AKIA', 'FEDCBA0987654321'].join('');
    const patterns = ['AKIA[0-9A-Z]{16}'];

    const singlePatch = [
      '@@ -10,2 +42,3 @@',
      ' const a = 1;',
      `+const secret = '${syntheticKey}';`,
      ' const b = 2;',
    ].join('\n');

    const singleFindings = scanPatchForbiddenContent('src/config.ts', singlePatch, patterns);
    assert.equal(singleFindings.length, 1);
    assert.equal(singleFindings[0]?.code, 'FORBIDDEN_CONTENT');
    assert.match(singleFindings[0]?.message ?? '', /at line 43 \(1 match, redacted: "AKIA…\[20 chars\]"\)/);
    assert.equal(singleFindings[0]?.message.includes(syntheticKey), false);

    const multiPatch = [
      '@@ -10,2 +42,5 @@',
      ' const a = 1;',
      `+const first = '${syntheticKey}';`,
      ' const b = 2;',
      `+const second = '${syntheticKey2}';`,
    ].join('\n');

    const multiFindings = scanPatchForbiddenContent('src/config.ts', multiPatch, patterns);
    assert.equal(multiFindings.length, 1);
    assert.match(multiFindings[0]?.message ?? '', /at lines 43, 45 \(2 matches, redacted: "AKIA…\[20 chars\]"\)/);
    assert.equal(multiFindings[0]?.message.includes(syntheticKey), false);
    assert.equal(multiFindings[0]?.message.includes(syntheticKey2), false);
  });

  it('falls back to added diff line index when hunk headers are absent and never leaks raw secrets', () => {
    const syntheticPem = ['-----BEGIN ', 'RSA PRIVATE KEY-----'].join('');
    const patch = `+const pem = '${syntheticPem}';`;
    const findings = scanPatchForbiddenContent('src/key.ts', patch, ['-----BEGIN (?:RSA |EC )?PRIVATE KEY-----']);

    assert.equal(findings.length, 1);
    assert.match(findings[0]?.message ?? '', /at added diff line 1 \(1 match, redacted: "----…\[31 chars\]"\)/);
    assert.equal(findings[0]?.message.includes(syntheticPem), false);
  });
});
