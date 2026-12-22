import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { renderNpmrc } from './registryConfig.ts';
import type {
  CommandRunner,
  CommandRunnerResult,
  PublishPlan,
  PublishReport,
  PublishResultEntry,
} from './types.ts';

const execFileAsync = promisify(execFile);

export const defaultCommandRunner: CommandRunner = async (command, args, options) => {
  try {
    const { stdout, stderr } = await execFileAsync(command, [...args], {
      cwd: options.cwd,
      env: options.env as NodeJS.ProcessEnv,
    });
    return { ok: true, code: 0, stdout: String(stdout), stderr: String(stderr) };
  } catch (error: unknown) {
    const err = error as { code?: number; stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      code: typeof err.code === 'number' ? err.code : 1,
      stdout: String(err.stdout || ''),
      stderr: String(err.stderr || err.message || 'Command failed'),
    };
  }
};

/** Execution controls allowing dry-run publishing and injected subprocess runners for tests. */
export interface ExecutePublishPlanOptions {
  dryRun?: boolean;
  runner?: CommandRunner;
  env?: Record<string, string | undefined>;
}

/**
 * Executes a validated `PublishPlan` in topological order against the configured
 * npm registry using an isolated temporary `.npmrc` file that is always cleaned up.
 */
export async function executePublishPlan(
  plan: PublishPlan,
  options: ExecutePublishPlanOptions = {},
): Promise<PublishReport> {
  const dryRun = Boolean(options.dryRun);
  const runner = options.runner ?? defaultCommandRunner;
  const baseEnv = options.env ?? process.env;
  const results: PublishResultEntry[] = [];

  if (!plan.ok) {
    for (const entry of plan.entries) {
      results.push({
        name: entry.name,
        version: entry.version,
        status: entry.action === 'invalid' ? 'failed' : 'skipped',
        registryUrl: plan.registry.registryUrl,
        reason: entry.reason,
      });
    }
    return Object.freeze({ ok: false, dryRun, registryUrl: plan.registry.registryUrl, results });
  }

  const hasAuthToken = Boolean(baseEnv[plan.registry.authTokenEnv]?.trim());
  const useOidcWithoutToken = plan.registry.provenance && !hasAuthToken;
  const tmpDir = useOidcWithoutToken
    ? null
    : await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-npm-publish-'));
  const npmrcPath = tmpDir ? path.join(tmpDir, '.npmrc') : null;
  if (npmrcPath) {
    await fs.writeFile(npmrcPath, renderNpmrc(plan.registry), 'utf8');
  }

  let allOk = true;
  try {
    for (const entry of plan.entries) {
      if (entry.action === 'skip-existing') {
        results.push({
          name: entry.name,
          version: entry.version,
          status: 'skipped',
          registryUrl: plan.registry.registryUrl,
          reason: entry.reason,
        });
        continue;
      }

      const args = [
        'publish',
        '--registry',
        plan.registry.registryUrl,
        '--tag',
        plan.registry.tag,
        '--access',
        plan.registry.access,
      ];

      if (npmrcPath) args.push('--userconfig', npmrcPath);
      if (plan.registry.provenance) args.push('--provenance');
      if (dryRun) args.push('--dry-run');

      const execRes: CommandRunnerResult = await runner('npm', args, {
        cwd: entry.dir,
        env: baseEnv,
      });
      if (!execRes.ok) {
        const combinedOutput = `${execRes.stderr}\n${execRes.stdout}`;
        if (/cannot publish over the previously published versions|EPUBLISHCONFLICT/i.test(combinedOutput)) {
          results.push({
            name: entry.name,
            version: entry.version,
            status: 'skipped',
            registryUrl: plan.registry.registryUrl,
            reason: `${entry.name}@${entry.version} already exists on write master (CDN read lag)`,
          });
          continue;
        }

        allOk = false;
        results.push({
          name: entry.name,
          version: entry.version,
          status: 'failed',
          registryUrl: plan.registry.registryUrl,
          reason: execRes.stderr.trim() || `npm publish exited with code ${execRes.code}`,
        });
        break;
      }

      results.push({
        name: entry.name,
        version: entry.version,
        status: dryRun ? 'dry-run' : 'published',
        registryUrl: plan.registry.registryUrl,
      });
    }
  } finally {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }

  return Object.freeze({
    ok: allOk,
    dryRun,
    registryUrl: plan.registry.registryUrl,
    results,
  });
}
