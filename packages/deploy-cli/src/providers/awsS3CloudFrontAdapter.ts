import { DEFAULT_RELEASE_PREFIX } from '@build-once-spa/contracts/env';
import { buildDeployPlan } from '../deployPlan.ts';
import type {
  HostingExecutionPlan,
  HostingPreviewCleanupSpec,
  HostingPreviewSpec,
  HostingProviderAdapter,
  HostingReleaseSpec,
  HostingRollbackSpec,
  ProviderCommandStep,
} from './types.ts';

const cleanSegment = (raw: string | undefined, fallback: string): string => {
  return (raw ?? fallback).trim().replace(/^\/+|\/+$/g, '') || fallback;
};

const requireBucket = (bucketName: string | undefined): string => {
  const trimmed = bucketName?.trim();
  if (!trimmed) throw new Error('AWS S3/CloudFront adapter requires a non-empty bucketName.');
  return trimmed;
};

/** Creates the AWS S3 + CloudFront reference implementation of `HostingProviderAdapter`. */
export const createAwsS3CloudFrontAdapter = (): HostingProviderAdapter => {
  return {
    provider: 'aws-s3-cloudfront',

    planRelease(spec: HostingReleaseSpec): HostingExecutionPlan {
      const plan = buildDeployPlan({
        mode: 'release', distDir: spec.distDir, bucketName: requireBucket(spec.bucketName),
        releaseId: spec.releaseId,
        ...(spec.distributionId !== undefined ? { distributionId: spec.distributionId } : {}),
        ...(spec.siteUrl !== undefined ? { siteUrl: spec.siteUrl } : {}),
        ...(spec.releasePrefix !== undefined ? { releasePrefix: spec.releasePrefix } : {}),
      });

      return {
        provider: 'aws-s3-cloudfront',
        operation: 'release',
        ...(plan.targetUrl !== undefined ? { targetUrl: plan.targetUrl } : {}),
        ...(plan.manifestUrl !== undefined ? { manifestUrl: plan.manifestUrl } : {}),
        invalidationPaths: plan.invalidationPaths,
        steps: plan.steps,
      };
    },

    planPreview(spec: HostingPreviewSpec): HostingExecutionPlan {
      const plan = buildDeployPlan({
        mode: 'preview', distDir: spec.distDir, bucketName: requireBucket(spec.bucketName),
        prNumber: spec.prNumber,
        ...(spec.distributionId !== undefined ? { distributionId: spec.distributionId } : {}),
        ...(spec.siteUrl !== undefined ? { siteUrl: spec.siteUrl } : {}),
        ...(spec.previewPrefix !== undefined ? { previewPrefix: spec.previewPrefix } : {}),
      });

      return {
        provider: 'aws-s3-cloudfront',
        operation: 'preview',
        ...(plan.targetUrl !== undefined ? { targetUrl: plan.targetUrl } : {}),
        ...(plan.manifestUrl !== undefined ? { manifestUrl: plan.manifestUrl } : {}),
        invalidationPaths: plan.invalidationPaths,
        steps: plan.steps,
      };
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
        steps: [{
          description: `Delete ephemeral S3 preview prefix s3://${bucket}/${prefix}/`,
          command: 'aws',
          args: [
            's3',
            'rm',
            `s3://${bucket}/${prefix}/`,
            '--recursive',
          ],
        }],
      };
    },

    planRollback(spec: HostingRollbackSpec): HostingExecutionPlan {
      const targetId = spec.targetReleaseId.trim();
      if (!targetId) throw new Error('Rollback requires a non-empty targetReleaseId.');

      const bucket = requireBucket(spec.bucketName);
      const source = `s3://${bucket}/${cleanSegment(spec.releasePrefix, DEFAULT_RELEASE_PREFIX)}/${targetId}/`;
      const steps: ProviderCommandStep[] = [{
        description: `Restore immutable release ${source} to s3://${bucket}/`,
        command: 'aws',
        args: [
          's3',
          'sync',
          source,
          `s3://${bucket}/`,
        ],
      }];

      if (spec.distributionId?.trim()) {
        steps.push({
          description: 'Invalidate CloudFront entrypoints (/index.html, /version.json)',
          command: 'aws',
          args: [
            'cloudfront',
            'create-invalidation',
            '--distribution-id',
            spec.distributionId.trim(),
            '--paths',
            '/index.html',
            '/version.json',
          ],
        });
      }

      const cleanUrl = spec.siteUrl?.trim().replace(/\/+$/, '');
      return {
        provider: 'aws-s3-cloudfront',
        operation: 'rollback',
        ...(cleanUrl ? { targetUrl: `${cleanUrl}/`, manifestUrl: `${cleanUrl}/version.json` } : {}),
        invalidationPaths: ['/index.html', '/version.json'],
        steps,
      };
    },
  };
};
