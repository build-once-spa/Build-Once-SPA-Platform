import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isProtectedSettingsPath, mergeRedactionCounts, redactText } from '../minerRedactor.ts';

describe('skills/miner/minerRedactor', () => {
  it('identifies protected harness settings paths across platforms', () => {
    assert.equal(isProtectedSettingsPath('.gemini/settings.json'), true);
    assert.equal(isProtectedSettingsPath('/tmp/.gemini/antigravity/settings.json'), true);
    assert.equal(isProtectedSettingsPath('/tmp/.gemini/antigravity-cli/settings.json'), true);
    assert.equal(isProtectedSettingsPath('/tmp/.gemini/config/config.json'), true);
    assert.equal(isProtectedSettingsPath('/tmp/.config/opencode/opencode.json'), true);
    assert.equal(isProtectedSettingsPath('/tmp/antigravity/history.jsonl'), false);
    assert.equal(isProtectedSettingsPath('/tmp/opencode/session.json'), false);
  });

  it('redacts tokens, emails, and workstation paths and merges counters', () => {
    const fakeToken = ['ghp', 'fixtureToken99999999999999'].join('_');
    const fakeEmail = ['engineer', 'example.org'].join('@');
    const fakePath = ['/Us', 'ers/fixture/workspace/app.ts'].join('');
    const sample = `token=${fakeToken} email=${fakeEmail} file=${fakePath}`;

    const res = redactText(sample);
    assert.doesNotMatch(res.text, new RegExp(fakeToken));
    assert.doesNotMatch(res.text, new RegExp(fakeEmail));
    assert.equal(res.text.includes('[REDACTED_TOKEN]'), true);
    assert.equal(res.text.includes('[REDACTED_EMAIL]'), true);
    assert.equal(res.text.includes('[REDACTED_PATH]'), true);
    assert.deepEqual(res.counts, { tokens: 1, emails: 1, paths: 1 });

    const merged = mergeRedactionCounts(res.counts, { tokens: 2, emails: 0, paths: 1 });
    assert.deepEqual(merged, { tokens: 3, emails: 1, paths: 2 });
  });
});
