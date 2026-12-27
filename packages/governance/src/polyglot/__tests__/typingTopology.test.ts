import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluatePolyglotTyping,
  normalizeTypingLevel,
  parseTypingStrictnessFlag,
  resolveFileTypingStrictness,
} from '../typingTopology.ts';

describe('typingTopology', () => {
  it('normalizes aliases, validates CLI flags, and picks most specific zone with newCodeFloor', () => {
    assert.equal(normalizeTypingLevel('permissive'), 0);
    assert.equal(normalizeTypingLevel('gradual'), 0.5);
    assert.equal(parseTypingStrictnessFlag('0.75'), 0.75);
    assert.throws(() => parseTypingStrictnessFlag('1.5'), /Invalid --typing-strictness/);

    const resolved = resolveFileTypingStrictness(
      'src/core/engine.ts',
      {
        default: 0.2,
        newCodeFloor: 0.8,
        previewHorizon: 0.15,
        zones: [
          { match: 'src/**', level: 0.3 },
          { match: 'src/core/**', level: 0.4 },
        ],
      },
      true,
    );
    assert.equal(resolved.matchedZone, 'src/core/**');
    assert.equal(resolved.effectiveLevel, 0.8);
    assert.equal(resolved.previewHorizon, 0.15);
  });

  it('emits blocking findings below level and lookahead warnings within previewHorizon', () => {
    const res = evaluatePolyglotTyping(
      [{ relPath: 'src/app.ts', content: 'export function f() { return eval("1"); }\n' }],
      { language: 'typescript' },
      { default: 0.2, previewHorizon: 0.4 },
    );
    assert.ok(res.blockingFindings.some((f) => f.ruleId === 'POLY-TS-NO-EVAL'));
    assert.ok(res.lookaheadWarnings.some((f) => f.ruleId === 'POLY-TS-EXPORT-RETURN-TYPE'));
  });
});
