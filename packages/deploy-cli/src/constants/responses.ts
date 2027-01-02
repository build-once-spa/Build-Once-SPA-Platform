import { CLI_RESPONSE_TYPE } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import type { CliResponseEnvelope } from '../types/dependencies.ts';

export const CLI_USAGE_TEXT = `build-once-spa <command> [options]

Commands:
  stamp          --dist <dir> --sha <sha> --ref <ref> [--release-id <id>] [--app-name <name>]
  stamp-static   --dist <dir> --platform <github-pages|cloudflare-pages|netlify|s3-cloudfront|firebase-hosting> [--base-path <path>] [--index-file index.html] [--site <firebaseSiteId>] [--project <gcpProjectId>]
  plan           --mode <preview|release> --dist <dir> [--provider aws-s3-cloudfront|gcp-firebase-hosting] (--bucket <name> | --project <gcpId> --site <siteId>) [--pr <num>] [--release-id <id>] [--expires <14d>] [--distribution-id <id>] [--site-url <url>]
  deploy         (same flags as plan; executes provider steps unless --dry-run is set)
  preview-cleanup --pr <num> [--provider aws-s3-cloudfront|gcp-firebase-hosting] (--bucket <name> | --project <gcpId> --site <siteId>) [--dry-run]
  rollback       (--target-release <id> | --target-sha <sha> | --auto-last-verified --repo <owner/repo> [--failed-sha <sha>]) [--provider aws-s3-cloudfront|gcp-firebase-hosting] (--bucket <name> | --project <gcpId> --site <siteId>) [--execute-rest] [--firebase-api-url <url>] [--open-revert-pr --issues <1,2> --reason <text>] [--api-base-url <url>] [--dry-run]
  verify         --url <url> [--platform <cloudfront|github-pages|cloudflare-pages|netlify|firebase-hosting>] [--expected-sha <sha>] [--deep-link <path>] [--preview-token <token>] [--retry-attempts <1-20>] [--retry-delay-ms <ms>] [--browser] [--browser-engine <auto|playwright|chrome>] [--expect-selector <css>] [--expect-text <text>] [--ignore-url-pattern <csv>]
  qualify        --url <url> [--routes /,/browse] [--dist-dir <dir>] [--viewports desktop-dark,desktop-light,mobile,tv-10ft] [--expected-sha <sha>] [--allow-mocks <csv>] [--json] [--markdown-out <file>] [--timeout-ms <ms>]
  pr-comment     --preview-url <url> --manifest-url <url> --sha <sha> [--retention-days <n>] [--verified]
  check-quality  [--root <repoDir>]
  lint           [--root <repoDir>] [--no-frameworks]
  coverage-gate  --tests <glob1,glob2> [--root <repoDir>] [--min-lines 80] [--min-branches 75] [--min-funcs 80] [--include <globs>] [--exclude <globs>]
  config         <validate|resolve> [--file <path> | --json <payload>] [--allowlist <k1,k2>] [--env-file <path>] [--defaults <json>] [--required <k1,k2>] [--environment <name>] [--scan-ambient]
  release-channels --config <path> [--channel <name>] [--env <name>] [--lockfile <path>] [--out-dir <dir>] [--dry-run] [--json]
  k8s            <plan|apply|preview|reap> [--spec <path> | --json <payload>] [--channel <name>] [--env <name>] [--namespace <ns>] [--pr <num>] [--slug <slug>] [--ttl-seconds <n>] [--dry-run] [--force]
  rfc-score          [--root <repoDir>] [--rfc-source <path|url>] [--rfc-repo <owner/repo>] [--ref <tag>] [--base <gitRef>] [--all] [--fail-under 85] [--warn-under 95] [--warn-only] [--allow-floating-ref] [--strict-remote] [--ai-advisory] [--format json|markdown] [--markdown-out <file>] [--sarif-out <file>]
  check-pr           [--root <dir>] [--config <path>] [--title <str>] [--body <str>] [--body-file <path>] [--labels <a,b>] [--repo <owner/repo> --pr <num>]
  sync-parent-issue  --repo <owner/repo> --issue <num> [--root <dir>] [--config <path>] [--dry-run]
  audit-ticket-drift --repos <owner/repo,...> [--root <dir>] [--config <path>] [--lookback-days 7] [--format json|markdown]
  ticket-delivery    --event <pr-opened|pr-merged|verification-failed|fix-pr-opened|live-verified> --repo <owner/repo> --issues <1,2> [--text <str>] [--sha <sha>] [--run-url <url>] [--live-url <url>] [--package <spec>] [--reason <text>] [--dry-run]`;

export const createSuccessfulResponse = <T>(
  message: string,
  data: T,
  statusCode: number = HTTP_STATUS.OK,
): CliResponseEnvelope<T> => {
  return {
    statusCode,
    ok: true,
    body: {
      code: statusCode,
      type: CLI_RESPONSE_TYPE.OK,
      message,
      data,
    },
  };
};

const formatCauseDetail = (cause: unknown): string | undefined => {
  if (cause === undefined || cause === null) return undefined;
  if (cause instanceof Error) {
    const nested = cause.cause !== undefined ? formatCauseDetail(cause.cause) : undefined;
    return nested ? `${cause.message} (cause: ${nested})` : cause.message;
  }
  return String(cause);
};

export const createFailedResponse = (
  type: string,
  message: string,
  statusCode = 400,
  cause?: unknown,
): CliResponseEnvelope<undefined> => {
  const causeDetail = formatCauseDetail(cause);
  return {
    statusCode,
    ok: false,
    body: {
      code: statusCode,
      type,
      message,
      ...(causeDetail === undefined ? {} : { cause: causeDetail }),
    },
  };
};
