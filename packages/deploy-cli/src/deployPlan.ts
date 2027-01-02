import { spawnSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { DEFAULT_RELEASE_PREFIX } from '@build-once-spa/contracts/env';
import { buildPreviewSteps } from './deploy/previewPlan.ts';
import { buildReleaseSteps } from './deploy/releasePlan.ts';
import { AWS_CLI_SERVICES } from './providers/constants.ts';

/** Canonical deployment plan modes supported by `buildDeployPlan`. */
export const DEPLOY_MODE = /*#__PURE__*/ Object.freeze({
  PREVIEW: 'preview',
  RELEASE: 'release',
} as const);

export type DeployMode = (typeof DEPLOY_MODE)[keyof typeof DEPLOY_MODE];

/** Input parameters describing the target bucket, artifact directory, and preview/release mode. */
export interface DeployPlanOptions {
  mode: DeployMode;
  distDir: string;
  bucketName: string;
  distributionId?: string;
  siteUrl?: string;
  prNumber?: number;
  releaseId?: string;
  previewPrefix?: string;
  releasePrefix?: string;
}

/** Single argv-based AWS CLI invocation avoiding shell interpolation during S3/CloudFront deploys. */
export interface AwsCommandStep {
  description: string;
  command: 'aws';
  args: string[];
}

/** Complete ordered deployment plan containing upload steps, cache invalidations, and live URLs. */
export interface DeployPlan {
  mode: DeployMode;
  targetUrl?: string;
  manifestUrl?: string;
  invalidationPaths: string[];
  steps: AwsCommandStep[];
}

const cleanSegment = (raw: string, fallback: string): string => {
  const cleaned = raw.trim().replace(/^\/+|\/+$/g, '');
  return cleaned || fallback;
};

const normalizeDistDir = (distDir: string): string => {
  return distDir.replace(/\/+$/, '');
};

/**
 * Computes a deterministic, shell-injection-safe AWS S3 + CloudFront deployment
 * plan with split Cache-Control headers (immutable hashed assets vs. short-TTL
 * HTML/version.json entrypoints).
 */
export const buildDeployPlan = (options: DeployPlanOptions): DeployPlan => {
  const distDir = normalizeDistDir(options.distDir);
  const bucket = options.bucketName.trim();
  if (!bucket) {
    throw new Error('bucketName is required.');
  }

  const previewPrefix = cleanSegment(options.previewPrefix ?? 'previews', 'previews');
  const releasePrefix = cleanSegment(options.releasePrefix ?? DEFAULT_RELEASE_PREFIX, DEFAULT_RELEASE_PREFIX);
  const cleanSiteUrl = options.siteUrl
    ? options.siteUrl.trim().replace(/\/+$/, '')
    : undefined;

  const built =
    options.mode === 'preview'
      ? buildPreviewSteps({
        distDir,
        bucket,
        previewPrefix,
        ...(options.prNumber !== undefined ? { prNumber: options.prNumber } : {}),
        ...(cleanSiteUrl !== undefined ? { cleanSiteUrl } : {}),
      })
      : buildReleaseSteps({
        distDir,
        bucket,
        releasePrefix,
        ...(options.releaseId !== undefined ? { releaseId: options.releaseId } : {}),
        ...(cleanSiteUrl !== undefined ? { cleanSiteUrl } : {}),
      });

  const steps = [...built.steps];
  if (options.distributionId && options.distributionId.trim()) {
    steps.push({
      description: `Invalidate CloudFront entrypoints (${built.invalidationPaths.join(', ')})`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.CLOUDFRONT,
        'create-invalidation',
        '--distribution-id',
        options.distributionId.trim(),
        '--paths',
        ...built.invalidationPaths,
      ],
    });
  }

  return {
    mode: options.mode,
    ...(built.targetUrl !== undefined ? { targetUrl: built.targetUrl } : {}),
    ...(built.manifestUrl !== undefined ? { manifestUrl: built.manifestUrl } : {}),
    invalidationPaths: built.invalidationPaths,
    steps,
  };
};

export const executeDeployPlan = (
  plan: DeployPlan,
  options: { dryRun?: boolean } = {},
): void => {
  for (const step of plan.steps) {
    if (options.dryRun) {
      continue;
    }

    const result = spawnSync(step.command, step.args, { stdio: STDIO_MODE.INHERIT });
    if (result.error) {
      throw new Error(`Failed to execute ${step.command}: ${result.error.message}`);
    }
    if (result.status !== 0) {
      throw new Error(
        `Step failed (${step.description}) with exit code ${result.status ?? 'unknown'}.`,
      );
    }
  }
};
