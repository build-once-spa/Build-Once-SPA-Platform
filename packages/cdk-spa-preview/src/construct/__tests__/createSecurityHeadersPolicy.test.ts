import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { createSecurityResponseHeadersPolicy } from '../createSecurityHeadersPolicy.ts';

describe('cdk-spa-preview createSecurityResponseHeadersPolicy', () => {
  it('synthesizes CloudFront ResponseHeadersPolicy with CSP, HSTS, XCTO, XFO, Referrer-Policy, and Permissions-Policy', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'SecurityHeadersStack');

    const { policy, resolved } = createSecurityResponseHeadersPolicy(stack, {
      appName: 'demo',
      environment: 'prod',
      noIndex: true,
    });

    assert.ok(policy.responseHeadersPolicyId);
    assert.equal(resolved.profile, 'strict');

    const template = Template.fromStack(stack);
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          ContentSecurityPolicy: Match.objectLike({ Override: true }),
          StrictTransportSecurity: Match.objectLike({
            AccessControlMaxAgeSec: 63072000,
            IncludeSubdomains: true,
            Override: true,
          }),
          ContentTypeOptions: { Override: true },
          FrameOptions: { FrameOption: 'DENY', Override: true },
          ReferrerPolicy: {
            ReferrerPolicy: 'strict-origin-when-cross-origin',
            Override: true,
          },
        }),
        CustomHeadersConfig: {
          Items: Match.arrayWith([
            Match.objectLike({ Header: 'Permissions-Policy', Override: true }),
            Match.objectLike({
              Header: 'X-Robots-Tag',
              Value: 'noindex, nofollow',
              Override: true,
            }),
          ]),
        },
      }),
    });
  });
});
