import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_TARGET_RUNTIME_BY_LANGUAGE,
  isSupportedRuntimeForLanguage,
  resolveTargetSpec,
  WEB_AND_PYTHON_TYPING_RULES,
} from '../targetMatrix.ts';

describe('targetMatrix', () => {
  it('resolves default runtimes per language and validates supported runtimes', () => {
    assert.deepEqual(resolveTargetSpec(), { language: 'typescript', runtime: DEFAULT_TARGET_RUNTIME_BY_LANGUAGE.typescript });
    assert.deepEqual(resolveTargetSpec({ language: 'python' }), { language: 'python', runtime: 'cpython-3.12' });
    assert.equal(isSupportedRuntimeForLanguage('cpp', 'native-desktop'), true);
    assert.equal(isSupportedRuntimeForLanguage('cpp', 'react'), false);
    assert.ok(WEB_AND_PYTHON_TYPING_RULES.length > 0);
  });

  it('throws a descriptive error when runtime does not belong to language', () => {
    assert.throws(
      () => resolveTargetSpec({ language: 'python', runtime: 'dotnet-webapi' }),
      /Unsupported runtime "dotnet-webapi" for language "python"/,
    );
  });
});
