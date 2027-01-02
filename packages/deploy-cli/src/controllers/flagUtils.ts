import type { CliFlags } from '../types/dependencies.ts';

/** Canonical CLI flag names shared across `@build-once-spa/deploy-cli` controllers. */
export const DEPLOY_CLI_FLAGS = Object.freeze({
  PROVIDER: 'provider',
  SITE: 'site',
  PROJECT: 'project',
  BUCKET: 'bucket',
  REPO: 'repo',
  PR: 'pr',
  DRY_RUN: 'dry-run',
  FORCE: 'force',
  JSON: 'json',
  CHANNEL: 'channel',
  NOW: 'now',
  FAILED_SHA: 'failed-sha',
  API_BASE_URL: 'api-base-url',
  ROOT: 'root',
  CONFIG: 'config',
} as const);

export const getRequiredFlag = (flags: CliFlags, key: string): string | null => {
  const value = flags[key];
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  return value.trim();
};

export const getOptionalFlag = (
  flags: CliFlags,
  key: string,
): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
};
