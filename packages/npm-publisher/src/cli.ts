import path from 'node:path';
import { runWorkspaceBoundaryLint } from './boundaryLint/runBoundaryLint.ts';
import { executePublishPlan } from './publishExecutor.ts';
import { buildPublishPlan } from './publishPlanner.ts';
import { parseProvenanceMode } from './provenancePolicy.ts';
import { createRegistryConfig, renderNpmrc } from './registryConfig.ts';
import type { CommandRunner, FetchLike } from './types.ts';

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

const getStringFlag = (flags: Record<string, string | boolean>, key: string): string | undefined => {
  const val = flags[key];
  return typeof val === 'string' ? val : undefined;
};

export const dispatchPublishCliCommand = async (
  argv: ReadonlyArray<string>,
  context: { cwd?: string; fetchImpl?: FetchLike; runner?: CommandRunner } = {},
): Promise<PublishCliResponse> => {
  const command = argv[0] || 'help';
  const flags = parseFlags(argv.slice(1));
  const cwd = context.cwd ?? process.cwd();

  const access: 'public' | 'restricted' =
    getStringFlag(flags, 'access') === 'restricted' ? 'restricted' : 'public';
  const registryUrl = getStringFlag(flags, 'registry');
  const scope = getStringFlag(flags, 'scope');
  const tag = getStringFlag(flags, 'tag');
  const authTokenEnv = getStringFlag(flags, 'auth-token-env');

  const provenanceRaw = flags['no-provenance'] ? false : flags['provenance'];
  const provenance = provenanceRaw !== undefined ? parseProvenanceMode(provenanceRaw) : undefined;
  const dryRun = Boolean(flags['dry-run']);

  const registryOpts = {
    ...(registryUrl !== undefined ? { registryUrl } : {}),
    ...(scope !== undefined ? { scope } : {}),
    ...(tag !== undefined ? { tag } : {}),
    ...(authTokenEnv !== undefined ? { authTokenEnv } : {}),
    ...(provenance !== undefined ? { provenance } : {}),
    access,
  };

  if (command === 'render-npmrc') {
    const cfg = createRegistryConfig(registryOpts);
    const npmrc = renderNpmrc(cfg);
    return {
      ok: true,
      rawText: npmrc,
      body: { code: 200, type: 'NPMRC_RENDERED', message: 'Rendered .npmrc', data: { npmrc } },
    };
  }

  if (command === 'boundary-lint') {
    const packagesDir = path.resolve(cwd, getStringFlag(flags, 'packages-dir') || '.');
    const cacheDir = getStringFlag(flags, 'cache');
    const report = await runWorkspaceBoundaryLint(packagesDir, {
      auditTarball: !Boolean(flags['no-tarball']),
      allowSourceMaps: Boolean(flags['allow-source-maps']),
      ...(cacheDir !== undefined ? { cacheDir } : {}),
      ...(context.runner !== undefined ? { runner: context.runner } : {}),
    });

    return {
      ok: report.ok,
      body: {
        code: report.ok ? 200 : 422,
        type: report.ok ? 'BOUNDARY_LINT_PASSED' : 'BOUNDARY_LINT_FAILED',
        message: report.ok ? 'Package boundary & tarball audit passed' : 'One or more packages failed boundary/tarball lint',
        data: report,
      },
    };
  }

  if (command === 'plan' || command === 'publish') {
    const packagesDir = path.resolve(cwd, getStringFlag(flags, 'packages-dir') || '.');
    const cacheDir = getStringFlag(flags, 'cache');

    const plan = await buildPublishPlan({
      ...registryOpts,
      packagesDir,
      dryRun,
      skipRegistryCheck: Boolean(flags['skip-registry-check']),
      ...(Boolean(flags['boundary-lint']) ? { boundaryLint: true } : {}),
      ...(cacheDir !== undefined ? { cacheDir } : {}),
      ...(context.runner !== undefined ? { runner: context.runner } : {}),
      ...(context.fetchImpl !== undefined ? { fetchImpl: context.fetchImpl } : {}),
    });

    if (command === 'plan') {
      return {
        ok: plan.ok,
        body: { code: plan.ok ? 200 : 422, type: plan.ok ? 'PUBLISH_PLAN_READY' : 'PUBLISH_PLAN_INVALID', message: plan.ok ? 'Publish plan validated' : 'One or more packages failed validation', data: plan },
      };
    }

    const report = await executePublishPlan(plan, { dryRun, ...(context.runner !== undefined ? { runner: context.runner } : {}) });
    return {
      ok: report.ok,
      body: { code: report.ok ? 200 : 500, type: report.ok ? 'PUBLISH_COMPLETED' : 'PUBLISH_FAILED', message: report.ok ? 'Publish completed' : 'Publish execution failed', data: report },
    };
  }

  const isHelp = command === 'help' || command === '--help';
  const helpText = [
    'Usage: build-once-spa-publish <plan|publish|boundary-lint|render-npmrc> [options]',
    'Options: --packages-dir <dir> --registry <url> --scope <@scope> --tag <tag> --access <public|restricted> --auth-token-env <ENV> --provenance [auto|true|false] --no-provenance --dry-run --skip-registry-check --boundary-lint --cache <dir>',
  ].join('\n');

  return {
    ok: isHelp,
    rawText: helpText,
    body: { code: isHelp ? 200 : 400, type: isHelp ? 'CLI_HELP' : 'UNKNOWN_COMMAND', message: isHelp ? 'CLI usage' : `Unknown command: ${command}` },
  };
};
