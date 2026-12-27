import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMultiToolHandoff,
  computeContextEchoDigest,
  verifyContextEcho,
} from '../multiToolHandoff.ts';

describe('agentic handoff multiToolHandoff', () => {
  it('computes deterministic 12-char CONTEXT_ECHO digests and verifies Turn-1 responses', () => {
    const digest = computeContextEchoDigest({
      toolAlias: 'codex',
      taskClass: 'code-and-unit-test',
      dataClassification: 'public-oss',
      selectedModules: ['b', 'a'],
      allowedCapabilities: ['read-repo'],
      ledgerMarkdown: '# Handoff',
    });
    assert.match(digest, /^[0-9a-f]{12}$/);
    assert.equal(verifyContextEcho(`CONTEXT_ECHO: ${digest}`, digest).ok, true);
    assert.equal(verifyContextEcho('CONTEXT_ECHO: 000000000000', digest).ok, false);
    assert.equal(verifyContextEcho('missing echo', digest).foundDigest, null);
  });

  it('blocks non-compliant privacy egress and produces compliant handoff packets', () => {
    const blocked = buildMultiToolHandoff({
      to: 'freebuff',
      taskClass: 'code-and-unit-test',
      roleTier: 'executor',
      dataClassification: 'private-repo',
      selectedModules: [],
      handoffLedgerPath: 'HANDOFF.md',
      ledgerMarkdown: '# Ledger',
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.errorCode, 'PRIVACY_EGRESS_BLOCKED');
    }

    const ok = buildMultiToolHandoff({
      to: 'aider',
      taskClass: 'code-and-unit-test',
      roleTier: 'executor',
      dataClassification: 'restricted-local',
      selectedModules: ['code-and-ts-style'],
      handoffLedgerPath: 'HANDOFF.md',
      ledgerMarkdown: '# Ledger',
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.ok(ok.resumePrompt.includes(`CONTEXT_ECHO: ${ok.contextEchoDigest}`));
    }
  });
});
