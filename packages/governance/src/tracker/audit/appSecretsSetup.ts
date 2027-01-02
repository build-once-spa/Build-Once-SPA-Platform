import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import { createGitHubAppJwt } from '../adapters/githubAppAuth.ts';
import { findLatestPemFile, getDefaultKeyVaultDir, relocateKeyToVault } from './appSecretsPem.ts';

export { findLatestPemFile, getDefaultKeyVaultDir };

/** Target scope for uploading a GitHub Actions secret via `gh secret set`. */
export interface SecretTarget {
  readonly scope: 'org' | 'repo';
  readonly target: string;
  readonly secretName: string;
  readonly visibility?: 'all' | 'private' | 'selected';
}

/** Injectable executor that writes a single secret value to GitHub Actions via stdin. */
export type GitHubSecretSetter = (target: SecretTarget, value: string) => void;

/** Parameterized options for provisioning GitHub App secrets across orgs and repos. */
export interface SetupGitHubAppSecretsOptions {
  readonly appId: string;
  readonly pemPath?: string;
  readonly vaultDir?: string;
  readonly pemSearchDirs?: readonly string[];
  readonly orgs?: readonly string[];
  readonly repos?: readonly string[];
  readonly visibility?: 'all' | 'private' | 'selected';
  readonly appIdSecretName?: string;
  readonly privateKeySecretName?: string;
  readonly moveToVault?: boolean;
  readonly cleanupPem?: boolean;
  readonly dryRun?: boolean;
  readonly setSecret?: GitHubSecretSetter;
}

/** Structured summary returned after validating and provisioning GitHub App secrets. */
export interface SetupGitHubAppSecretsResult {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly appId: string;
  readonly pemPath: string;
  readonly pemDisposition: 'kept' | 'vaulted' | 'deleted';
  readonly targets: readonly SecretTarget[];
}

/** Default `gh secret set` writer passing secret bytes via stdin (never CLI argv). */
export const defaultGhSecretSetter = (target: SecretTarget, value: string): void => {
  const args =
    target.scope === 'org'
      ? [
        'secret',
        'set',
        target.secretName,
        '--org',
        target.target,
        '--visibility',
        target.visibility ?? 'all',
      ]
      : ['secret', 'set', target.secretName, '--repo', target.target];

  const proc = spawnSync('gh', args, { input: value, encoding: 'utf8' });
  if (proc.status !== 0) {
    const detail = (proc.stderr || proc.stdout || '').trim();
    const hint =
      target.scope === 'org' && /403|admin|permission/i.test(detail)
        ? ' Run `gh auth refresh -s admin:org` first to grant org-secrets scope.'
        : '';
    throw new Error(`gh ${args.join(' ')} failed: ${detail}${hint}`);
  }
};

/**
 * Cryptographically validates a GitHub App ID + PEM private key, uploads both secrets
 * across the requested GitHub orgs/repos, and optionally moves the key to a `0600` vault or deletes it.
 */
export const setupGitHubAppSecrets = (
  options: SetupGitHubAppSecretsOptions,
): SetupGitHubAppSecretsResult => {
  const appId = options.appId.trim();
  if (!appId) throw new Error('GitHub App ID (--app-id) is required.');
  if (options.moveToVault && options.cleanupPem) {
    throw new Error('Cannot combine --vault and --cleanup-pem; choose either vaulting or deletion.');
  }

  const orgs = (options.orgs ?? []).map((s) => s.trim()).filter(Boolean);
  const repos = (options.repos ?? []).map((s) => s.trim()).filter(Boolean);
  if (orgs.length === 0 && repos.length === 0) {
    throw new Error('Provide at least one target via --orgs <org,...> or --repos <owner/repo,...>.');
  }

  const vaultDir = options.vaultDir ?? getDefaultKeyVaultDir();
  const searchDirs = options.pemSearchDirs ?? [vaultDir, path.join(os.homedir(), 'Downloads')];
  const resolvedPemPath = options.pemPath?.trim()
    ? path.resolve(options.pemPath.trim())
    : findLatestPemFile(searchDirs);
  if (!resolvedPemPath || !fs.existsSync(resolvedPemPath)) {
    throw new Error(`No .pem private key found in ${searchDirs.join(' or ')}. Pass --pem <path>.`);
  }

  const pemContent = fs.readFileSync(resolvedPemPath, 'utf8');
  createGitHubAppJwt(appId, pemContent);

  const appIdSecret = options.appIdSecretName?.trim() || GOV_ENV_VAR.APP_ID;
  const keySecret = options.privateKeySecretName?.trim() || GOV_ENV_VAR.APP_PRIVATE_KEY;
  const visibility = options.visibility ?? 'all';
  const targets: SecretTarget[] = [];

  for (const org of orgs) {
    targets.push({
      scope: 'org',
      target: org,
      secretName: appIdSecret,
      visibility,
    });
    targets.push({
      scope: 'org',
      target: org,
      secretName: keySecret,
      visibility,
    });
  }

  for (const repo of repos) {
    targets.push({ scope: 'repo', target: repo, secretName: appIdSecret });
    targets.push({ scope: 'repo', target: repo, secretName: keySecret });
  }

  const dryRun = Boolean(options.dryRun);
  let finalPemPath = resolvedPemPath;
  let pemDisposition: 'kept' | 'vaulted' | 'deleted' = 'kept';

  if (!dryRun) {
    const setter = options.setSecret ?? defaultGhSecretSetter;
    for (const item of targets) {
      setter(item, item.secretName === appIdSecret ? appId : pemContent);
    }

    if (options.moveToVault) {
      finalPemPath = relocateKeyToVault(resolvedPemPath, vaultDir, pemContent);
      pemDisposition = 'vaulted';
    } else if (options.cleanupPem) {
      fs.unlinkSync(resolvedPemPath);
      pemDisposition = 'deleted';
    }
  }

  return {
    ok: true,
    dryRun,
    appId,
    pemPath: finalPemPath,
    pemDisposition,
    targets,
  };
};
