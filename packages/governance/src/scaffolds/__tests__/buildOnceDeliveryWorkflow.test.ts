import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderBuildOnceDeliveryWorkflow } from '../buildOnceDeliveryWorkflow.ts';

describe('renderBuildOnceDeliveryWorkflow', () => {
  it('renders single-DAG build, parallel firebase/pages deploys, and post-preview PR gate', () => {
    const yaml = renderBuildOnceDeliveryWorkflow({
      configPath: 'build-once-spa.config.ts',
      firebase: { gcpProjectId: 'p', firebaseSiteId: 's' },
      pages: { basePath: '/' },
      requireTicket: true,
    });

    assert.match(yaml, /^name: CI & Deploy$/m);
    assert.match(yaml, /build-and-verify:\n    name: Checks/);
    assert.match(yaml, /deploy-firebase:/);
    assert.match(yaml, /deploy-pages:/);
    assert.equal(yaml.includes('pr-policy-gate:'), false);
    assert.match(yaml, /types: \[opened, synchronize, reopened, ready_for_review, closed\]/);
    assert.match(yaml, /pages: write/);
  });

  it('renders minimal workflow when firebase and pages are omitted', () => {
    const yaml = renderBuildOnceDeliveryWorkflow({});
    assert.match(yaml, /contents: read/);
    assert.doesNotMatch(yaml, /deploy-firebase:/);
    assert.match(yaml, /changes:\n    name: Detect Changes/);
    assert.match(yaml, /docs-fast-path:\n    name: Docs Fast Path/);
  });

  it('omits docs fast path when docsFastPath is false', () => {
    const yaml = renderBuildOnceDeliveryWorkflow({ docsFastPath: false });
    assert.doesNotMatch(yaml, /docs-fast-path:/);
    assert.doesNotMatch(yaml, /Detect Changes/);
  });
});
