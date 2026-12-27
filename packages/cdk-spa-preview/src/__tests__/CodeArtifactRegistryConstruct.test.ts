import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CodeArtifactRegistryConstruct } from '../CodeArtifactRegistryConstruct.ts';

describe('cdk-spa-preview CodeArtifactRegistryConstruct', () => {
  it('synthesizes CodeArtifact domain, repository, and least-privilege IAM policies', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'TestRegistryStack');
    new CodeArtifactRegistryConstruct(stack, 'Registry', {
      domainName: 'openclient-domain',
      repositoryName: 'openclient-npm',
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CodeArtifact::Domain', 1);
    template.resourceCountIs('AWS::CodeArtifact::Repository', 1);
    template.resourceCountIs('AWS::IAM::ManagedPolicy', 2);
  });

  it('rejects invalid CodeArtifact domain or repository names', () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, 'InvalidRegistryStack');
    assert.throws(
      () => new CodeArtifactRegistryConstruct(stack, 'BadDomain', { domainName: 'BAD_DOMAIN', repositoryName: 'valid-repo' }),
      /Invalid CodeArtifact domainName/,
    );
    assert.throws(
      () => new CodeArtifactRegistryConstruct(stack, 'BadRepo', { domainName: 'valid-domain', repositoryName: '-bad-repo' }),
      /Invalid CodeArtifact repositoryName/,
    );
  });
});
