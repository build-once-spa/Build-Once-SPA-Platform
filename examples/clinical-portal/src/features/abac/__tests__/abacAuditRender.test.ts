import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeAbacHtml, renderAbacAuditTrace, renderAbacPmScorecard } from '../abacAuditRender.ts';
import { evaluateAbacAccess } from '../abacSimulator.ts';
import { ABAC_PRINCIPALS } from '../abacPrincipals.ts';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';

describe('examples/clinical-portal abacAuditRender', () => {
  it('escapes HTML and renders scorecard and audit trace cards for policy decisions', () => {
    assert.equal(escapeAbacHtml('<a>"b"&</a>'), '&lt;a&gt;&quot;b&quot;&amp;&lt;/a&gt;');
    assert.equal(renderAbacPmScorecard('', []), '');
    assert.ok(renderAbacAuditTrace([]).includes('Run 7-Probe Proof Now'));

    const principal = ABAC_PRINCIPALS[1];
    const targetCase = SYNTHETIC_INTAKE_CASES[0];
    assert.ok(principal && targetCase);
    const decision = evaluateAbacAccess(principal, targetCase, 'GetItem');
    assert.ok(renderAbacPmScorecard('7 of 7 Passed', [decision]).includes('ALL CHECKS PASSED'));
    assert.ok(renderAbacAuditTrace([decision]).includes(targetCase.caseId));
  });
});
