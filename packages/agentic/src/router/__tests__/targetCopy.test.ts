import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_TARGET_LABELS,
  TARGET_LABEL_KEY,
  isTargetLabelKey,
  resolveTargetLabel,
} from '../targetCopy.ts';

describe('agentic router targetCopy', () => {
  it('validates target label keys and resolves default and translated labels', () => {
    assert.equal(Object.keys(TARGET_LABEL_KEY).length, 11);
    assert.equal(isTargetLabelKey(TARGET_LABEL_KEY.OLLAMA_LOCAL_CODER), true);
    assert.equal(isTargetLabelKey('unknown-target'), false);

    assert.equal(
      resolveTargetLabel(TARGET_LABEL_KEY.OLLAMA_LOCAL_CODER),
      DEFAULT_TARGET_LABELS[TARGET_LABEL_KEY.OLLAMA_LOCAL_CODER],
    );

    const translated = resolveTargetLabel(TARGET_LABEL_KEY.FREEBUFF_CLI, (key) =>
      key === TARGET_LABEL_KEY.FREEBUFF_CLI ? 'Freebuff Custom' : undefined,
    );
    assert.equal(translated, 'Freebuff Custom');
  });
});
