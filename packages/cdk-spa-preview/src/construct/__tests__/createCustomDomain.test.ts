import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { attachDomainAliasRecords, resolveCustomDomain } from '../createCustomDomain.ts';

describe('cdk-spa-preview createCustomDomain', () => {
  it('returns empty bindings when no custom domain is provided and imports hosted zone + certificate when provided', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'DomainStack');
    assert.deepEqual(resolveCustomDomain(stack, undefined), {});

    const resolved = resolveCustomDomain(stack, {
      domainName: 'app.example.com',
      hostedZoneId: 'Z123456',
      zoneName: 'example.com',
      certificateArn: 'arn:aws:acm:us-east-1:123456789012:certificate/abc',
    });
    assert.ok(resolved.hostedZone);
    assert.ok(resolved.certificate);
    assert.equal(typeof attachDomainAliasRecords, 'function');

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::Route53::RecordSet', 0);
  });
});
