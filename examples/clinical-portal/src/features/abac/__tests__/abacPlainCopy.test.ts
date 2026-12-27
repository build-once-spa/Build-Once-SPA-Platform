import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ABAC_PRINCIPALS } from '../abacPrincipals.ts';
import {
  CLINICAL_PM_SCORECARD_COPY,
  describeAbacBusinessImpact,
  describeAbacScenario,
} from '../abacPlainCopy.ts';
import { SYNTHETIC_INTAKE_CASES } from '#portal/shared/data/portalData';

describe('examples/clinical-portal abacPlainCopy', () => {
  it('formats plain-English executive scorecard, scenarios, and policy impact verdicts', () => {
    assert.ok(CLINICAL_PM_SCORECARD_COPY.headline.includes('7 of 7'));
    const coord = ABAC_PRINCIPALS.find((p) => p.id === 'north-coord');
    const westCase = SYNTHETIC_INTAKE_CASES.find((c) => c.institutionId === 'clinic-west');
    assert.ok(coord && westCase);

    const scenario = describeAbacScenario(coord, westCase, 'GetItem');
    assert.ok(scenario.includes('Westside Outpatient Clinic'));
    const impact = describeAbacBusinessImpact('IAM_LEADING_KEYS_DENY', coord, westCase, 'GetItem');
    assert.ok(impact.includes('row-prefix ABAC'));
    assert.ok(
      describeAbacBusinessImpact('EDGE_PREVIEW_403', coord, westCase, 'GetItem').includes('CDN Edge Function'),
    );
  });
});
