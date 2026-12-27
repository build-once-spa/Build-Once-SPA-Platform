import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { SpaPlatformStack } from '../SpaPlatformStack.ts';

describe('example-cdk-app SpaPlatformStack', () => {
  it('synthesizes BuildOnceSpaConstruct resources inside an AWS CDK Stack', () => {
    const app = new cdk.App();
    const stack = new SpaPlatformStack(app, 'TestPlatformStack', {
      spa: { appName: 'demo', environment: 'stg', previewRetentionDays: 7 },
    });
    const template = Template.fromStack(stack);
    assert.ok(template);
    template.resourceCountIs('AWS::S3::Bucket', 1);
    template.resourceCountIs('AWS::CloudFront::Distribution', 1);
  });
});
