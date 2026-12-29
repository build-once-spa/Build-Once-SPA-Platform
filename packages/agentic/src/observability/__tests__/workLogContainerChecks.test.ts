import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  classifyAndScanContainers,
  shouldExemptAdaptiveShortOrChecklist,
  validateRunningScriptProvenance,
} from '../workLogContainerChecks.ts';
import type { WorkLogViolation } from '../workLogValidator.ts';

describe('workLogContainerChecks', () => {
  it('scans containers, checks adaptive exemption, and flags heredoc/missing provenance', () => {
    const out: WorkLogViolation[] = [];
    const lines = ['```bash', 'npm test', '```', '**Running:** python3 - <<\'PY\''];
    const mask = classifyAndScanContainers(lines, out);
    assert.deepEqual(mask, [true, true, true, false]);
    assert.equal(out[0]?.code, 'COMMAND_IN_CONTAINER');

    validateRunningScriptProvenance(lines, mask, out);
    assert.ok(out.some((v) => v.code === 'INLINE_HEREDOC_IN_RUNNING'));
    assert.equal(shouldExemptAdaptiveShortOrChecklist(['- [x] Done'], [false]), true);
  });
});
