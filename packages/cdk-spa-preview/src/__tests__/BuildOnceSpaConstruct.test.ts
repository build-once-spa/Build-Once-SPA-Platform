import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { BuildOnceSpaConstruct } from '../BuildOnceSpaConstruct.ts';

describe('cdk-spa-preview BuildOnceSpaConstruct', () => {
  it('synthesizes S3 OAC bucket, CloudFront distribution, viewer-request function, and outputs', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'TestSpaStack');
    const construct = new BuildOnceSpaConstruct(stack, 'Spa', {
      appName: 'demo-app',
      environment: 'stg',
      canary: { canaryReleasePath: '/releases/v2', rolloutPercentage: 10 },
    });

    assert.ok(construct.siteUrl.startsWith('https://'));
    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::S3::Bucket', 1);
    template.resourceCountIs('AWS::CloudFront::Distribution', 1);
    template.resourceCountIs('AWS::CloudFront::Function', 1);
  });
});
