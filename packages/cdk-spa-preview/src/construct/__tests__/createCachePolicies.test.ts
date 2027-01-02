import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createSpaCachePolicies } from '../createCachePolicies.ts';

describe('cdk-spa-preview createCachePolicies', () => {
  it('creates immutable asset policy, HTML entry policy with canary allowlists, and noindex headers', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'PolicyStack');
    const policies = createSpaCachePolicies(stack, {
      appName: 'demo',
      environment: 'prod',
      canary: {
        canaryReleasePath: '/releases/v2',
        rolloutPercentage: 25,
        cookieName: 'rel_c',
        queryParamName: 'rel_q',
      },
    });

    assert.ok(policies.assetCachePolicy);
    assert.ok(policies.htmlEntryCachePolicy);
    assert.ok(policies.previewNoIndexHeadersPolicy);

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudFront::CachePolicy', 2);
    template.resourceCountIs('AWS::CloudFront::ResponseHeadersPolicy', 1);
  });
});
