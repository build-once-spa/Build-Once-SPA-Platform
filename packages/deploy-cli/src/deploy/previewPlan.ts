import type { AwsCommandStep } from '../deployPlan.ts';
import { AWS_CLI_SERVICES } from '../providers/constants.ts';

/** Generated AWS S3 upload commands, CloudFront invalidation paths, and preview URLs for a PR. */
export interface PreviewPlanResult {
  steps: AwsCommandStep[];
  invalidationPaths: string[];
  targetUrl?: string;
  manifestUrl?: string;
}

export const buildPreviewSteps = ({
  distDir,
  bucket,
  previewPrefix,
  prNumber,
  cleanSiteUrl,
}: {
  distDir: string;
  bucket: string;
  previewPrefix: string;
  prNumber?: number;
  cleanSiteUrl?: string;
}): PreviewPlanResult => {
  if (!prNumber || !Number.isInteger(prNumber) || prNumber <= 0) {
    throw new Error('Preview mode requires a positive integer prNumber.');
  }

  const prefix = `${previewPrefix}/pr-${prNumber}`;
  const s3Target = `s3://${bucket}/${prefix}`;

  const steps: AwsCommandStep[] = [
    {
      description: `Sync preview static assets to ${s3Target}/ (30m cache)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'sync',
        `${distDir}/`,
        `${s3Target}/`,
        '--delete',
        '--exclude',
        'index.html',
        '--exclude',
        'version.json',
        '--cache-control',
        'public, max-age=1800',
      ],
    },
    {
      description: `Upload preview index.html to ${s3Target}/index.html (60s cache)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'cp',
        `${distDir}/index.html`,
        `${s3Target}/index.html`,
        '--cache-control',
        'public, max-age=60, must-revalidate',
        '--content-type',
        'text/html; charset=utf-8',
      ],
    },
    {
      description: `Upload preview version.json to ${s3Target}/version.json (60s cache)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'cp',
        `${distDir}/version.json`,
        `${s3Target}/version.json`,
        '--cache-control',
        'public, max-age=60, must-revalidate',
        '--content-type',
        'application/json; charset=utf-8',
      ],
    },
  ];

  const invalidationPaths = [`/${prefix}/index.html`, `/${prefix}/version.json`];
  const targetUrl = cleanSiteUrl ? `${cleanSiteUrl}/${prefix}/` : undefined;
  const manifestUrl = targetUrl ? `${targetUrl}version.json` : undefined;

  return {
    steps,
    invalidationPaths,
    ...(targetUrl !== undefined ? { targetUrl } : {}),
    ...(manifestUrl !== undefined ? { manifestUrl } : {}),
  };
};
