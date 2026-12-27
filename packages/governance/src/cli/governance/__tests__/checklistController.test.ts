import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleRenderChecklist } from '../checklistController.ts';

describe('checklistController', () => {
  it('renders domain-scoped markdown and JSON checklists from --files', async () => {
    const mdRes = await handleRenderChecklist({
      command: 'render-checklist',
      flags: { files: 'infra/iam.ts', labels: 'area:infra' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(mdRes.ok, true);
    assert.match(mdRes.rawText ?? '', /## Operational Readiness Checklist/);
    assert.match(mdRes.rawText ?? '', /Cloud IAM \/ Backend/);

    const jsonRes = await handleRenderChecklist({
      command: 'render-checklist',
      flags: { files: 'README.md', format: 'json' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(jsonRes.rawText, undefined);
  });
});
