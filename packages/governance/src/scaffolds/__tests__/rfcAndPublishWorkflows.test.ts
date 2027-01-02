import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderNpmPublishWorkflow, renderRfcComplianceWorkflow } from '../rfcAndPublishWorkflows.ts';

describe('rfcAndPublishWorkflows', () => {
  it('renders RFC compliance workflow and scoped npm publish workflow', () => {
    const rfcYaml = renderRfcComplianceWorkflow({
      configPath: 'build-once-spa.config.ts',
      rfcRef: 'v2.48',
      allFiles: true,
    });
    assert.match(rfcYaml, /^name: RFC Gate$/m);
    assert.match(rfcYaml, /rfc-compliance:\n    name: Compliance/);
    assert.match(rfcYaml, /types: \[opened, synchronize, reopened, ready_for_review, edited\]/);
    assert.match(rfcYaml, /rfc-ref: v2\.48/);
    assert.match(rfcYaml, /all-files: true/);
    assert.match(rfcYaml, /reusable-rfc-compliance\.yml@main/);

    const pubYaml = renderNpmPublishWorkflow({
      scope: '@openclient',
      buildCommand: 'npm run build',
      verifyCommand: 'npm test',
      provenanceMode: 'auto',
      trackDeliveryTickets: true,
    });
    assert.match(pubYaml, /^name: Publish npm$/m);
    assert.match(pubYaml, /publish-npm:\n    name: Packages/);
    assert.match(pubYaml, /scope: '@openclient'/);
    assert.match(pubYaml, /provenance-mode: 'auto'/);
    assert.match(pubYaml, /track-delivery-tickets: true/);
    assert.match(pubYaml, /reusable-npm-publish\.yml@main/);
  });
});
