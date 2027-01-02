import type { AwsCommandStep } from '../deployPlan.ts';
import { AWS_CLI_SERVICES, DEPLOY_ARTIFACT_PATHS } from '../providers/constants.ts';

/** Generated immutable-release plus root-promotion AWS steps, invalidations, and target URLs. */
export interface ReleasePlanResult {
  steps: AwsCommandStep[];
  invalidationPaths: string[];
  targetUrl?: string;
  manifestUrl?: string;
}

const buildEntrypointCopySteps = (
  distDir: string,
  s3Target: string,
  label: string,
): AwsCommandStep[] => {
  return [
    {
      description: `${label} index.html to ${s3Target}/index.html (300s cache)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'cp',
        `${distDir}/index.html`,
        `${s3Target}/index.html`,
        '--cache-control',
        'public, max-age=300, must-revalidate',
        '--content-type',
        'text/html; charset=utf-8',
      ],
    },
    {
      description: `${label} version.json to ${s3Target}/version.json (300s cache)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'cp',
        `${distDir}/version.json`,
        `${s3Target}/version.json`,
        '--cache-control',
        'public, max-age=300, must-revalidate',
        '--content-type',
        'application/json; charset=utf-8',
      ],
    },
  ];
};

export const buildReleaseSteps = ({
  distDir,
  bucket,
  releasePrefix,
  releaseId,
  cleanSiteUrl,
}: {
  distDir: string;
  bucket: string;
  releasePrefix: string;
  releaseId?: string;
  cleanSiteUrl?: string;
}): ReleasePlanResult => {
  const cleanReleaseId = releaseId?.trim();
  if (!cleanReleaseId) {
    throw new Error('Release mode requires a non-empty releaseId.');
  }

  const releaseTarget = `s3://${bucket}/${releasePrefix}/${cleanReleaseId}`;
  const rootTarget = `s3://${bucket}`;

  const steps: AwsCommandStep[] = [
    {
      description: `Publish immutable release assets to ${releaseTarget}/ (1-year immutable)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'sync',
        `${distDir}/`,
        `${releaseTarget}/`,
        '--exclude',
        'index.html',
        '--exclude',
        'version.json',
        '--cache-control',
        'public, max-age=31536000, immutable',
      ],
    },
    ...buildEntrypointCopySteps(distDir, releaseTarget, 'Publish pinned release'),
    {
      description: `Promote immutable release assets to ${rootTarget}/ (additive sync)`,
      command: 'aws',
      args: [
        AWS_CLI_SERVICES.S3,
        'sync',
        `${distDir}/`,
        `${rootTarget}/`,
        '--exclude',
        'index.html',
        '--exclude',
        'version.json',
        '--cache-control',
        'public, max-age=31536000, immutable',
      ],
    },
    ...buildEntrypointCopySteps(distDir, rootTarget, 'Promote'),
  ];

  return {
    steps,
    invalidationPaths: [DEPLOY_ARTIFACT_PATHS.INDEX_HTML, DEPLOY_ARTIFACT_PATHS.VERSION_JSON],
    ...(cleanSiteUrl ? { targetUrl: `${cleanSiteUrl}/`, manifestUrl: `${cleanSiteUrl}/version.json` } : {}),
  };
};
