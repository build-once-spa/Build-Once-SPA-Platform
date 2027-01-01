import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { BuildOnceSpaConstruct } from '../BuildOnceSpaConstruct.ts';

describe('cdk-spa-preview BuildOnceSpaConstruct', () => {
  it('synthesizes S3 OAC bucket, CloudFront distribution with security headers, viewer-request function, and outputs', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'TestSpaStack');
    const construct = new BuildOnceSpaConstruct(stack, 'Spa', {
      appName: 'demo-app',
      environment: 'stg',
      canary: { canaryReleasePath: '/releases/v2', rolloutPercentage: 10 },
    });

    assert.ok(construct.siteUrl.startsWith('https://'));
    assert.ok(construct.securityHeadersPolicy);
    assert.equal(construct.securityDefaults.oacRequired, true);
    assert.equal(construct.securityDefaults.blockPublicAccess, 'BLOCK_ALL');

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::S3::Bucket', 1);
    template.resourceCountIs('AWS::CloudFront::Distribution', 1);
    template.resourceCountIs('AWS::CloudFront::Function', 1);
    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
    template.resourceCountIs('AWS::CloudFront::ResponseHeadersPolicy', 3);

    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
    template.hasResourceProperties('AWS::S3::BucketPolicy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Allow',
            Principal: { Service: 'cloudfront.amazonaws.com' },
            Action: 's3:GetObject',
          }),
        ]),
      },
    });
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentTypeOptions: { Override: true },
          FrameOptions: { FrameOption: 'DENY', Override: true },
        }),
      }),
    });
  });

  it('preserves opt-out when enableSecurityHeaders is false', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'OptOutSpaStack');
    const construct = new BuildOnceSpaConstruct(stack, 'Spa', {
      appName: 'legacy-app',
      environment: 'dev',
      enableSecurityHeaders: false,
    });

    assert.equal(construct.securityHeadersPolicy, undefined);
    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudFront::ResponseHeadersPolicy', 1);
  });
});
