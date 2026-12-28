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

    assert.match(yaml, /^name: CI$/m);
    assert.match(yaml, /build-and-verify:/);
    assert.match(yaml, /deploy-firebase:/);
    assert.match(yaml, /deploy-pages:/);
    assert.match(yaml, /pr-policy-gate:/);
    assert.doesNotMatch(yaml, /pr-policy-gate:\n\s+needs:/);
    assert.match(yaml, /types: \[opened, synchronize, reopened, ready_for_review, edited, labeled, unlabeled, closed\]/);
    assert.match(yaml, /pages: write/);
  });

  it('renders minimal workflow when firebase and pages are omitted', () => {
    const yaml = renderBuildOnceDeliveryWorkflow({});
    assert.match(yaml, /contents: read/);
    assert.doesNotMatch(yaml, /deploy-firebase:/);
  });
});
