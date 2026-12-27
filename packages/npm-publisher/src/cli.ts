import path from 'node:path';
import { executePublishPlan } from './publishExecutor.ts';
import { buildPublishPlan } from './publishPlanner.ts';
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

function parseFlags(argv: ReadonlyArray<string>): Record<string, string | boolean> {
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
}

function getStringFlag(flags: Record<string, string | boolean>, key: string): string | undefined {
  const val = flags[key];
  return typeof val === 'string' ? val : undefined;
}

export async function dispatchPublishCliCommand(
  argv: ReadonlyArray<string>,
  context: { cwd?: string; fetchImpl?: FetchLike; runner?: CommandRunner } = {},
): Promise<PublishCliResponse> {
  const command = argv[0] || 'help';
  const flags = parseFlags(argv.slice(1));
  const cwd = context.cwd ?? process.cwd();

  const access: 'public' | 'restricted' =
    getStringFlag(flags, 'access') === 'restricted' ? 'restricted' : 'public';
  const registryUrl = getStringFlag(flags, 'registry');
  const scope = getStringFlag(flags, 'scope');
  const tag = getStringFlag(flags, 'tag');
  const authTokenEnv = getStringFlag(flags, 'auth-token-env');

  const registryOpts = {
    ...(registryUrl !== undefined ? { registryUrl } : {}),
    ...(scope !== undefined ? { scope } : {}),
    ...(tag !== undefined ? { tag } : {}),
    ...(authTokenEnv !== undefined ? { authTokenEnv } : {}),
    access,
    provenance: Boolean(flags['provenance']),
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

  if (command === 'plan' || command === 'publish') {
    const packagesDir = path.resolve(cwd, getStringFlag(flags, 'packages-dir') || '.');
    const skipRegistryCheck = Boolean(flags['skip-registry-check']);
    const plan = await buildPublishPlan({
      ...registryOpts,
      packagesDir,
      skipRegistryCheck,
      ...(context.fetchImpl !== undefined ? { fetchImpl: context.fetchImpl } : {}),
    });

    if (command === 'plan') {
      return {
        ok: plan.ok,
        body: {
          code: plan.ok ? 200 : 422,
          type: plan.ok ? 'PUBLISH_PLAN_READY' : 'PUBLISH_PLAN_INVALID',
          message: plan.ok ? 'Publish plan validated' : 'One or more packages failed validation',
          data: plan,
        },
      };
    }

    const report = await executePublishPlan(plan, {
      dryRun: Boolean(flags['dry-run']),
      ...(context.runner !== undefined ? { runner: context.runner } : {}),
    });
    return {
      ok: report.ok,
      body: {
        code: report.ok ? 200 : 500,
        type: report.ok ? 'PUBLISH_COMPLETED' : 'PUBLISH_FAILED',
        message: report.ok ? 'Publish completed' : 'Publish execution failed',
        data: report,
      },
    };
  }

  const isHelp = command === 'help' || command === '--help';
  const helpText = [
    'Usage: build-once-spa-publish <command> [options]',
    '',
    'Commands:',
    '  plan          Discover, topologically sort, validate, and diff packages against an injected npm registry',
    '  publish       Execute an idempotent topological npm publish against an injected npm registry',
    '  render-npmrc  Emit a scoped .npmrc referencing an injectable registry URL & token env variable',
    '',
    'Options:',
    '  --packages-dir <dir>     Package root or multi-package directory (default: .)',
    '  --registry <url>         Injectable npm registry URL (or NPM_REGISTRY_URL)',
    '  --scope <@scope>         Optional npm scope routing (e.g. @openclient)',
    '  --tag <dist-tag>         npm dist-tag (default: latest)',
    '  --access <mode>          public | restricted (default: public)',
    '  --auth-token-env <NAME>  Env var holding registry token (default: NPM_TOKEN)',
    '  --dry-run                Run npm publish --dry-run',
    '  --skip-registry-check    Plan without querying remote registry metadata',
  ].join('\n');

  return {
    ok: isHelp,
    rawText: helpText,
    body: {
      code: isHelp ? 200 : 400,
      type: isHelp ? 'CLI_HELP' : 'UNKNOWN_COMMAND',
      message: isHelp ? 'CLI usage' : `Unknown command: ${command}`,
    },
  };
}
