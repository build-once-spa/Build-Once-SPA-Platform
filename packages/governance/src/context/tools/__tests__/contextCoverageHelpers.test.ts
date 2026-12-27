import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  extractCoverageLeads,
  firstCoverageWords,
  normalizeCoverageText,
  readCoverageEquivalence,
} from '../contextCoverageHelpers.ts';

describe('contextCoverageHelpers', () => {
  it('normalizes pin-stripped text, extracts archive leads, and loads equivalence maps', () => {
    assert.equal(normalizeCoverageText('**RFC-001 v2.48** Strict Rule'), 'rfc 001 strict rule');
    assert.equal(firstCoverageWords('One two three four five', 3), 'one two three');

    const leads = extractCoverageLeads('- **Bold Lead** MUST hold\n  - nested\n- Plain bullet words here\n');
    assert.equal(leads.length, 2);
    assert.equal(leads[0]?.must, true);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-help-'));
    try {
      const problems: string[] = [];
      fs.writeFileSync(path.join(dir, 'eq.json'), JSON.stringify({ a: 'b', bad: 123 }));
      const eq = readCoverageEquivalence(dir, 'eq.json', problems);
      assert.deepEqual(eq, { a: 'b' });
      assert.deepEqual(problems, []);

      readCoverageEquivalence(dir, 'missing.json', problems);
      assert.match(problems[0] ?? '', /MISSING equivalence map/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
