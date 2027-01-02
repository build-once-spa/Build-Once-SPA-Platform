import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { validateProductSpecContract } from '../index.ts';
import { evaluateNonAstRuleOnFile, isLineAllowed } from '../rfc/rfcRuleEvaluator.ts';
import type { RfcRuleSpec } from '../rfc/types/score.ts';

function repoWithInvariant(id: string, category: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-prefix-'));
  fs.mkdirSync(path.join(dir, 'spec'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tests/a.test.ts'), `it('[${id}] ok', () => {});\n`);
  const invariant = {
    id,
    category,
    blocking: true,
    verification: { testFile: 'tests/a.test.ts', testTag: id },
  };
  fs.writeFileSync(path.join(dir, 'spec/product-spec.json'), JSON.stringify({ schemaVersion: '1.0', invariants: [invariant] }));
  return dir;
}

const WILDCARD_RULE: RfcRuleSpec = {
  id: 'RFC-003-NO-WILDCARD-IAM',
  rfc: 'RFC-003',
  section: '§1',
  title: 'Wildcard IAM',
  tier: 'MUST',
  engine: 'pattern',
  pattern: "resources\\s*:\\s*\\[\\s*'\\*'\\s*\\]",
  appliesTo: ['**/*.ts'],
  weight: 10,
  why: 'test',
  fixSuggestion: 'test',
  docUrl: 'https://example.invalid',
};

describe('RFC-005 spec id prefixes (LAY, MED) and deprecated category alias', () => {
  it('should accept SPEC-LAY-* ids with the layout category', () => {
    assert.equal(validateProductSpecContract(repoWithInvariant('SPEC-LAY-001', 'layout')).ok, true);
  });

  it('should accept SPEC-MED-* ids with the media category', () => {
    assert.equal(validateProductSpecContract(repoWithInvariant('SPEC-MED-001', 'media')).ok, true);
  });

  it('should still accept the deprecated business-logic alias for SPEC-BIZ-*', () => {
    assert.equal(validateProductSpecContract(repoWithInvariant('SPEC-BIZ-001', 'business-logic')).ok, true);
  });

  it('should reject a mismatched category for SPEC-LAY-*', () => {
    assert.equal(validateProductSpecContract(repoWithInvariant('SPEC-LAY-001', 'visual')).ok, false);
  });
});

describe('rfc-allow line-scoped suppression', () => {
  it('should suppress only the matching rule on the next line when a reason is given', () => {
    const src = "// rfc-allow RFC-003-NO-WILDCARD-IAM: AWS requires it\nresources: ['*'],\n";
    assert.equal(evaluateNonAstRuleOnFile(WILDCARD_RULE, 'a.ts', src, false).length, 0);
  });

  it('should not suppress when the reason is empty', () => {
    const src = "// rfc-allow RFC-003-NO-WILDCARD-IAM:\nresources: ['*'],\n";
    assert.equal(evaluateNonAstRuleOnFile(WILDCARD_RULE, 'a.ts', src, false).length, 1);
  });

  it('should not suppress a different rule id', () => {
    assert.equal(isLineAllowed('RFC-003-NO-WILDCARD-IAM', '// rfc-allow RFC-001-OTHER: reason'), false);
  });

  it('should not suppress a match two lines below the comment', () => {
    const src = "// rfc-allow RFC-003-NO-WILDCARD-IAM: reason\n\nresources: ['*'],\n";
    assert.equal(evaluateNonAstRuleOnFile(WILDCARD_RULE, 'a.ts', src, false).length, 1);
  });
});
