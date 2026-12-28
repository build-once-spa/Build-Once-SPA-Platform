import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PROTECTED_HARNESS_SETTINGS_SUFFIXES,
  ProtectedHarnessSettingsError,
  assertMutableByActor,
  isProtectedHarnessSettingsPath,
} from '../protectedBoundary.ts';

describe('harnessConfig/protectedBoundary (#442)', () => {
  it('matches canonical protected suffixes across POSIX and Windows separators', () => {
    assert.equal(PROTECTED_HARNESS_SETTINGS_SUFFIXES.length, 2);
    assert.equal(isProtectedHarnessSettingsPath('/tmp/home/.gemini/antigravity-cli/settings.json'), true);
    assert.equal(isProtectedHarnessSettingsPath('/tmp/home/.gemini/config/config.json'), true);
    assert.equal(isProtectedHarnessSettingsPath('C:\\Users\\dev\\.gemini\\config\\config.json'), true);
    assert.equal(isProtectedHarnessSettingsPath('.gemini/antigravity-cli/settings.json'), true);
    assert.equal(isProtectedHarnessSettingsPath('/tmp/home/.config/opencode/opencode.json'), false);
    assert.equal(isProtectedHarnessSettingsPath('/tmp/home/.custom/secret.json', ['/.custom/secret.json']), true);
    assert.equal(isProtectedHarnessSettingsPath('/tmp/home/.custom/secret.json', ['.custom/secret.json']), true);
    assert.equal(isProtectedHarnessSettingsPath('/tmp/home/other.json', ['']), false);
  });

  it('throws ProtectedHarnessSettingsError for agent actor and allows user actor', () => {
    const protectedFile = '/tmp/home/.gemini/config/config.json';
    assert.throws(
      () => assertMutableByActor(protectedFile, 'agent'),
      ProtectedHarnessSettingsError,
    );
    assert.doesNotThrow(() => assertMutableByActor(protectedFile, 'user'));
    assert.doesNotThrow(() => assertMutableByActor('/tmp/home/.claude/settings.json', 'agent'));
  });
});
