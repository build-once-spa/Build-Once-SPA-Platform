import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DOTNET_AND_CPP_TYPING_RULES, POLYGLOT_TYPING_RULES } from '../typingRules.ts';

describe('typingRules', () => {
  it('combines web/python and dotnet/cpp rules with valid activation thresholds in (0, 1]', () => {
    assert.ok(DOTNET_AND_CPP_TYPING_RULES.some((r) => r.id === 'POLY-CS-NO-EMPTY-CATCH'));
    assert.ok(DOTNET_AND_CPP_TYPING_RULES.some((r) => r.id === 'POLY-CPP-NO-UNSAFE-CSTR'));
    assert.ok(POLYGLOT_TYPING_RULES.length > DOTNET_AND_CPP_TYPING_RULES.length);

    for (const rule of POLYGLOT_TYPING_RULES) {
      assert.ok(rule.tau > 0 && rule.tau <= 1, `Invalid tau for ${rule.id}`);
      assert.ok(rule.extensions.length > 0);
    }
  });
});
