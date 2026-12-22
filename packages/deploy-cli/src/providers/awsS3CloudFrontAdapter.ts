import { buildDeployPlan } from '../deployPlan.ts';
import type {
  HostingExecutionPlan,
  HostingPreviewCleanupSpec,
  HostingPreviewSpec,
  HostingProviderAdapter,
  HostingReleaseSpec,
  HostingRollbackSpec,
  ProviderCommandStep,
} from './hostingTypes.ts';

function cleanSegment(raw: string | undefined, fallback: string): string {
  return (raw ?? fallback).trim().replace(/^\/+|\/+$/g, '') || fallback;
}

function requireBucket(bucketName: string | undefined): string {
  const trimmed = bucketName?.trim();
  if (!trimmed) throw new Error('AWS S3/CloudFront adapter requires a non-empty bucketName.');
  return trimmed;
}

/** Creates the AWS S3 + CloudFront reference implementation of `HostingProviderAdapter`. */
export function createAwsS3CloudFrontAdapter(): HostingProviderAdapter {
  return {
    provider: 'aws-s3-cloudfront',

    planRelease(spec: HostingReleaseSpec): HostingExecutionPlan {
      const plan = buildDeployPlan({
        mode: 'release', distDir: spec.distDir, bucketName: requireBucket(spec.bucketName),
        releaseId: spec.releaseId, distributionId: spec.distributionId, siteUrl: spec.siteUrl, releasePrefix: spec.releasePrefix,
      });

      return { provider: 'aws-s3-cloudfront', operation: 'release', targetUrl: plan.targetUrl, manifestUrl: plan.manifestUrl, invalidationPaths: plan.invalidationPaths, steps: plan.steps };
    },

    planPreview(spec: HostingPreviewSpec): HostingExecutionPlan {
      const plan = buildDeployPlan({
        mode: 'preview', distDir: spec.distDir, bucketName: requireBucket(spec.bucketName),
        prNumber: spec.prNumber, distributionId: spec.distributionId, siteUrl: spec.siteUrl, previewPrefix: spec.previewPrefix,
      });

      return { provider: 'aws-s3-cloudfront', operation: 'preview', targetUrl: plan.targetUrl, manifestUrl: plan.manifestUrl, invalidationPaths: plan.invalidationPaths, steps: plan.steps };
    },

    planPreviewCleanup(spec: HostingPreviewCleanupSpec): HostingExecutionPlan {
      if (!Number.isInteger(spec.prNumber) || spec.prNumber <= 0) {
        throw new Error('Preview cleanup requires a positive integer prNumber.');
      }

      const bucket = requireBucket(spec.bucketName);
      const prefix = `${cleanSegment(spec.previewPrefix, 'previews')}/pr-${spec.prNumber}`;
      return {
        provider: 'aws-s3-cloudfront',
        operation: 'preview-cleanup',
        invalidationPaths: [],
        steps: [{ description: `Delete ephemeral S3 preview prefix s3://${bucket}/${prefix}/`, command: 'aws', args: ['s3', 'rm', `s3://${bucket}/${prefix}/`, '--recursive'] }],
      };
    },

    planRollback(spec: HostingRollbackSpec): HostingExecutionPlan {
      const targetId = spec.targetReleaseId.trim();
      if (!targetId) throw new Error('Rollback requires a non-empty targetReleaseId.');

      const bucket = requireBucket(spec.bucketName);
      const source = `s3://${bucket}/${cleanSegment(spec.releasePrefix, 'releases')}/${targetId}/`;
      const steps: ProviderCommandStep[] = [{ description: `Restore immutable release ${source} to s3://${bucket}/`, command: 'aws', args: ['s3', 'sync', source, `s3://${bucket}/`] }];

      if (spec.distributionId?.trim()) {
        steps.push({
          description: 'Invalidate CloudFront entrypoints (/index.html, /version.json)',
          command: 'aws',
          args: ['cloudfront', 'create-invalidation', '--distribution-id', spec.distributionId.trim(), '--paths', '/index.html', '/version.json'],
        });
      }

      const cleanUrl = spec.siteUrl?.trim().replace(/\/+$/, '');
      return {
        provider: 'aws-s3-cloudfront',
        operation: 'rollback',
        targetUrl: cleanUrl ? `${cleanUrl}/` : undefined,
        manifestUrl: cleanUrl ? `${cleanUrl}/version.json` : undefined,
        invalidationPaths: ['/index.html', '/version.json'],
        steps,
      };
    },
  };
}
