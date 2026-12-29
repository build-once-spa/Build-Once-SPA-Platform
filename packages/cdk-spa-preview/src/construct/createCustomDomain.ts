import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import type { Construct } from 'constructs';

/** Route 53 hosted-zone and optional ACM certificate bindings for a custom SPA domain. */
export interface CustomDomainConfig {
  readonly domainName: string;
  readonly hostedZoneId: string;
  readonly zoneName: string;
  readonly certificateArn?: string;
}

export const resolveCustomDomain = (
  scope: Construct,
  domain?: CustomDomainConfig,
): {
  hostedZone?: route53.IHostedZone;
  certificate?: acm.ICertificate;
} => {
  if (!domain) {
    return {};
  }

  const hostedZone = route53.HostedZone.fromHostedZoneAttributes(
    scope,
    'HostedZone',
    {
      hostedZoneId: domain.hostedZoneId,
      zoneName: domain.zoneName,
    },
  );

  const certificate = domain.certificateArn
    ? acm.Certificate.fromCertificateArn(
        scope,
        'ImportedCertificate',
        domain.certificateArn,
      )
    : new acm.Certificate(scope, 'SiteCertificate', {
        domainName: domain.domainName,
        validation: acm.CertificateValidation.fromDns(hostedZone),
      });

  return { hostedZone, certificate };
};

export const attachDomainAliasRecords = (
  scope: Construct,
  {
    domain,
    hostedZone,
    distribution,
  }: {
    domain?: CustomDomainConfig;
    hostedZone?: route53.IHostedZone;
    distribution: cloudfront.Distribution;
  },
): void => {
  if (!domain || !hostedZone) {
    return;
  }

  const aliasTarget = route53.RecordTarget.fromAlias(
    new targets.CloudFrontTarget(distribution),
  );

  new route53.ARecord(scope, 'AliasRecordA', {
    zone: hostedZone,
    recordName: domain.domainName,
    target: aliasTarget,
  });

  new route53.AaaaRecord(scope, 'AliasRecordAAAA', {
    zone: hostedZone,
    recordName: domain.domainName,
    target: aliasTarget,
  });
};
