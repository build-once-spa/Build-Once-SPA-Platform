import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderGoodhartAuditWorkflow } from '#scaffolds/goodhartAuditWorkflow.ts';

describe('renderGoodhartAuditWorkflow', () => {
  it('renders a manifest-triggered and scheduled human-guarded Draft PR workflow without auto-merge', () => {
    const yml = renderGoodhartAuditWorkflow();
    assert.match(yml, /rules\/rfc-manifest\.json/);
    assert.match(yml, /schedule:/);
    assert.match(yml, /audit-rules/);
    assert.match(yml, /gh pr create --draft/);
    assert.doesNotMatch(yml, /gh pr merge/);
    assert.doesNotMatch(yml, /--auto/);
  });
});
