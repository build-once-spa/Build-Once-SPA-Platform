import * as cdk from 'aws-cdk-lib';
import * as codeartifact from 'aws-cdk-lib/aws-codeartifact';
import * as iam from 'aws-cdk-lib/aws-iam';
import type * as kms from 'aws-cdk-lib/aws-kms';
import { Construct } from 'constructs';

const DOMAIN_NAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;
const REPO_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/** Configuration boundary for provisioning an IaC-managed private AWS CodeArtifact npm registry. */
export interface CodeArtifactRegistryConstructProps {
  readonly domainName: string;
  readonly repositoryName: string;
  readonly upstreamExternalConnection?: string | null;
  readonly encryptionKey?: kms.IKey;
  readonly description?: string;
}

export class CodeArtifactRegistryConstruct extends Construct {
  public readonly domain: codeartifact.CfnDomain;
  public readonly repository: codeartifact.CfnRepository;
  public readonly readPolicy: iam.ManagedPolicy;
  public readonly publishPolicy: iam.ManagedPolicy;

  constructor(scope: Construct, id: string, props: CodeArtifactRegistryConstructProps) {
    super(scope, id);

    if (!DOMAIN_NAME_RE.test(props.domainName)) {
      throw new Error(`Invalid CodeArtifact domainName "${props.domainName}".`);
    }

    if (!REPO_NAME_RE.test(props.repositoryName)) {
      throw new Error(`Invalid CodeArtifact repositoryName "${props.repositoryName}".`);
    }

    const upstream =
      props.upstreamExternalConnection === undefined
        ? 'public:npmjs'
        : props.upstreamExternalConnection;

    this.domain = new codeartifact.CfnDomain(this, 'RegistryDomain', {
      domainName: props.domainName,
      ...(props.encryptionKey ? { encryptionKey: props.encryptionKey.keyArn } : {}),
    });

    this.repository = new codeartifact.CfnRepository(this, 'NpmRepository', {
      domainName: this.domain.domainName,
      repositoryName: props.repositoryName,
      description:
        props.description ??
        'IaC-managed private npm registry for build-once SPA and component packages.',
      ...(upstream ? { externalConnections: [upstream] } : {}),
    });
    this.repository.addResourceDependency(this.domain);

    const stack = cdk.Stack.of(this);
    const domainArn = this.domain.attrArn;
    const repoArn = this.repository.attrArn;
    const packageArn = stack.formatArn({
      service: 'codeartifact',
      resource: 'package',
      resourceName: `${props.domainName}/${props.repositoryName}/*`,
    });

    const bearerTokenStatement = new iam.PolicyStatement({
      sid: 'AllowCodeArtifactServiceBearerToken',
      actions: ['sts:GetServiceBearerToken'],
      // rfc-allow RFC-003-NO-WILDCARD-IAM: AWS requires Resource * for sts:GetServiceBearerToken; scoped by sts:AWSServiceName condition
      resources: ['*'],
      conditions: {
        StringEquals: { 'sts:AWSServiceName': 'codeartifact.amazonaws.com' },
      },
    });

    const domainAuthStatement = new iam.PolicyStatement({
      sid: 'AllowScopedDomainAuthToken',
      actions: ['codeartifact:GetAuthorizationToken'],
      resources: [domainArn],
    });

    const readRepoStatement = new iam.PolicyStatement({
      sid: 'AllowScopedRepositoryRead',
      actions: [
        'codeartifact:GetRepositoryEndpoint',
        'codeartifact:ReadFromRepository',
      ],
      resources: [repoArn],
    });

    this.readPolicy = new iam.ManagedPolicy(this, 'RegistryReadPolicy', {
      description: `Least-privilege npm read access to CodeArtifact ${props.domainName}/${props.repositoryName}`,
      statements: [bearerTokenStatement, domainAuthStatement, readRepoStatement],
    });

    const publishPackageStatement = new iam.PolicyStatement({
      sid: 'AllowScopedPackagePublish',
      actions: [
        'codeartifact:PublishPackageVersion',
        'codeartifact:PutPackageMetadata',
      ],
      resources: [packageArn],
    });

    this.publishPolicy = new iam.ManagedPolicy(this, 'RegistryPublishPolicy', {
      description: `Least-privilege npm publish access to CodeArtifact ${props.domainName}/${props.repositoryName}`,
      statements: [
        bearerTokenStatement,
        domainAuthStatement,
        readRepoStatement,
        publishPackageStatement,
      ],
    });

    new cdk.CfnOutput(this, 'CodeArtifactDomainName', {
      value: this.domain.domainName,
    });
    new cdk.CfnOutput(this, 'CodeArtifactRepositoryName', {
      value: this.repository.repositoryName,
    });
    new cdk.CfnOutput(this, 'CodeArtifactRepositoryArn', {
      value: repoArn,
    });
  }
}
