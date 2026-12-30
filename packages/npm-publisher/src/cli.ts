import path from 'node:path';
import { handleApiSurfaceCliCommand } from './apiSurface/cliHandler.ts';
import { runWorkspaceBoundaryLint } from './boundaryLint/runBoundaryLint.ts';
import { PublishPolicyError } from './policy/profile.ts';
import { parseProvenanceMode } from './provenancePolicy.ts';
import { executePublishPlan } from './publishExecutor.ts';
import { buildPublishPlan } from './publishPlanner.ts';
import { createRegistryConfig, renderNpmrc } from './registryConfig.ts';
import type { CommandRunner, CreateRegistryConfigOptions, FetchLike } from './types.ts';

/** Structured JSON status body returned inside every npm-publisher CLI envelope. */
export interface PublishCliEnvelopeBody {
  readonly code: number;
  readonly type: string;
  readonly message: string;
  readonly data?: unknown;
}

/** Uniform CLI command result carrying success state, structured payload, and optional text output. */
export interface PublishCliResponse {
  readonly ok: boolean;
  readonly body: PublishCliEnvelopeBody;
  readonly rawText?: string;
}

const parseFlags = (argv: ReadonlyArray<string>): Record<string, string | boolean> => {
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (!token.startsWith('--')) continue;

    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }
  return flags;
};

const getStr = (flags: Record<string, string | boolean>, key: string): string | undefined => {
  const val = flags[key];
  return typeof val === 'string' ? val : undefined;
};

const buildRegistryOpts = (flags: Record<string, string | boolean>): CreateRegistryConfigOptions => {
  const registryUrl = getStr(flags, 'registry');
  const scope = getStr(flags, 'scope');
  const tag = getStr(flags, 'tag');
  const authTokenEnv = getStr(flags, 'auth-token-env');
  const provenanceRaw = flags['no-provenance'] ? false : flags['provenance'];
  const provenance = provenanceRaw !== undefined ? parseProvenanceMode(provenanceRaw) : undefined;

  return {
    ...(registryUrl !== undefined ? { registryUrl } : {}),
    ...(scope !== undefined ? { scope } : {}),
    ...(tag !== undefined ? { tag } : {}),
    ...(authTokenEnv !== undefined ? { authTokenEnv } : {}),
    ...(provenance !== undefined ? { provenance } : {}),
    access: getStr(flags, 'access') === 'restricted' ? 'restricted' : 'public',
  };
};

export const dispatchPublishCliCommand = async (
  argv: ReadonlyArray<string>,
  context: { cwd?: string; fetchImpl?: FetchLike; runner?: CommandRunner } = {},
): Promise<PublishCliResponse> => {
  const command = argv[0] || 'help';
  const flags = parseFlags(argv.slice(1));
  const cwd = context.cwd ?? process.cwd();
  const registryOpts = buildRegistryOpts(flags);

  if (command === 'render-npmrc') {
    const npmrc = renderNpmrc(createRegistryConfig(registryOpts));
    return { ok: true, rawText: npmrc, body: { code: 200, type: 'NPMRC_RENDERED', message: 'Rendered .npmrc', data: { npmrc } } };
  }

  if (command === 'api-diff' || command === 'check-semver') {
    return handleApiSurfaceCliCommand(command, flags, cwd);
  }

  if (command === 'boundary-lint') {
    const packagesDir = path.resolve(cwd, getStr(flags, 'packages-dir') || '.');
    const cacheDir = getStr(flags, 'cache');
    const report = await runWorkspaceBoundaryLint(packagesDir, {
      auditTarball: !Boolean(flags['no-tarball']),
      allowSourceMaps: Boolean(flags['allow-source-maps']),
      ...(cacheDir !== undefined ? { cacheDir } : {}),
      ...(context.runner !== undefined ? { runner: context.runner } : {}),
    });

    return {
      ok: report.ok,
      body: { code: report.ok ? 200 : 422, type: report.ok ? 'BOUNDARY_LINT_PASSED' : 'BOUNDARY_LINT_FAILED', message: report.ok ? 'Package boundary & tarball audit passed' : 'One or more packages failed boundary/tarball lint', data: report },
    };
  }

  if (command === 'plan' || command === 'publish') {
    const [packagesDir, cacheDir, dryRun] = [path.resolve(cwd, getStr(flags, 'packages-dir') || '.'), getStr(flags, 'cache'), Boolean(flags['dry-run'])];
    const [profile, channel, prereleaseId] = [getStr(flags, 'profile'), getStr(flags, 'channel'), getStr(flags, 'prerelease-id')];

    try {
      const plan = await buildPublishPlan({
        ...registryOpts,
        packagesDir,
        dryRun,
        skipRegistryCheck: Boolean(flags['skip-registry-check']),
        ...(Boolean(flags['boundary-lint']) ? { boundaryLint: true } : {}),
        ...(cacheDir !== undefined ? { cacheDir } : {}),
        ...(context.runner !== undefined ? { runner: context.runner } : {}),
        ...(context.fetchImpl !== undefined ? { fetchImpl: context.fetchImpl } : {}),
        ...(profile !== undefined ? { profile } : {}),
        ...(channel !== undefined ? { channel } : {}),
        ...(prereleaseId !== undefined ? { prereleaseId } : {}),
        ...(flags['force-latest'] || flags['force'] ? { forceLatestTag: true } : {}),
        ...(flags['require-signature'] ? { requireSignature: true } : {}),
      });

      if (command === 'plan') {
        return { ok: plan.ok, body: { code: plan.ok ? 200 : 422, type: plan.ok ? 'PUBLISH_PLAN_READY' : 'PUBLISH_PLAN_INVALID', message: plan.ok ? 'Publish plan validated' : 'One or more packages failed validation', data: plan } };
      }

      const report = await executePublishPlan(plan, { dryRun, ...(context.runner !== undefined ? { runner: context.runner } : {}) });
      return { ok: report.ok, body: { code: report.ok ? 200 : 500, type: report.ok ? 'PUBLISH_COMPLETED' : 'PUBLISH_FAILED', message: report.ok ? 'Publish completed' : 'Publish execution failed', data: report } };
    } catch (err) {
      if (err instanceof PublishPolicyError) {
        return { ok: false, body: { code: 422, type: err.code, message: err.message, data: err.details } };
      }
      throw err;
    }
  }

  const isHelp = command === 'help' || command === '--help';
  const helpText = [
    'Usage: build-once-spa-publish <plan|publish|boundary-lint|render-npmrc|api-diff|check-semver> [options]',
    'Options: --packages-dir <dir> --registry <url> --scope <@scope> --tag <tag> --profile <release|prerelease> --channel <dev|stg|prd> --prerelease-id <id> --force-latest --require-signature --access <public|restricted> --auth-token-env <ENV> --provenance [auto|true|false] --no-provenance --dry-run --skip-registry-check --boundary-lint --cache <dir> --before <dts> --after <dts> --base-version <semver> --proposed-version <semver> --waiver <reason> --fail-on-breaking',
  ].join('\n');

  return {
    ok: isHelp,
    rawText: helpText,
    body: { code: isHelp ? 200 : 400, type: isHelp ? 'CLI_HELP' : 'UNKNOWN_COMMAND', message: isHelp ? 'CLI usage' : `Unknown command: ${command}` },
  };
};
